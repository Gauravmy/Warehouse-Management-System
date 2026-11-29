# Design

## 1. Architecture

```
┌──────────────────────────────┐        HTTPS / JSON (REST)        ┌──────────────────────────────┐
│  React SPA (this repo)       │  ───────────────────────────────▶ │  Django + DRF API            │
│  Vite · TypeScript · Mantine │   Authorization: Token <key>      │  (warehouse-management-api-) │
│  Recharts · React Router     │  ◀───────────────────────────────  │  services.py = transactions  │
│  polls every 2.5 s           │        JSON + error envelope       │  permissions.py = roles      │
└──────────────────────────────┘                                    └───────────────┬──────────────┘
                                                                                    │ Django ORM
                                                                     ┌──────────────▼──────────────┐
                                                                     │ SQLite (local / evaluation) │
                                                                     │ PostgreSQL (production)     │
                                                                     └─────────────────────────────┘
```

- **Two independent applications in two repositories.** The frontend is a static bundle: `npm start` serves it with
  Vite, and production uses `npm run build` on a static host. The backend is a stateless WSGI app (gunicorn in
  production, `runserver` locally).
- **The API is the single source of truth.** The UI never derives stock state on its own. After its own operation it
  re-fetches, and it polls for everyone else's.
- **Backend layering:** views parse input with serializers, `warehouse/services.py` holds all state-changing business
  logic inside transactions, models plus database constraints guard the invariants, and `errors.py` gives every error
  the same JSON shape.

### Frontend structure

```
src/api/        client.ts (fetch wrapper, error type, token), types.ts
src/auth/       AuthContext (session, permission checks, auto sign-out on 401)
src/hooks/      usePolling (immediate + interval + on tab focus)
src/components/ AppLayout, WarehouseGrid, LoadPalletModal, UnloadConfirmModal, PalletFacts, StatCards, PageHeader
src/pages/      Login, Dashboard, Warehouse, PalletDetails, Shuttle, Auditor, Users, Unauthorized, NotFound
e2e/            Playwright specs + helpers
```

Required pages map as follows: Login (`/login`), Dashboard (`/dashboard`), Warehouse map (`/warehouse`), Pallet
details (`/pallets/:id`, plus the side panel on the map), Load dialog (modal), Unload confirmation (modal), Shuttle
status (`/shuttle`), Auditor dashboard (`/auditor`), Admin user management (`/users`) and Unauthorized
(`/unauthorized`).

## 2. Database design

| Model | Key fields | Constraints |
|---|---|---|
| `accounts.User` (custom `AbstractUser`) | `username`, `password` (PBKDF2), `role`, `is_active` | `role ∈ {ADMIN, AUDITOR, TECHNICIAN}` (CHECK) |
| `Role` | Django `TextChoices` enum | – |
| `Location` | `code` (A1…E5), `column`, `row`, `is_transfer_point` | unique `code`, unique (`column`,`row`), CHECK column ∈ A–E, row 1–5 |
| `Pallet` | `pallet_number`, `barcode`, `product_name`, `quantity`, `location` (OneToOne, nullable), `status` (`STORED`/`UNLOADED`), loaded/unloaded at & by, `last_location_code` | **OneToOne location** (one pallet per location), **unique `lower(pallet_number)` WHERE status = STORED**, CHECK stored ⇔ location set, CHECK quantity ≥ 1 |
| `StockMovement` | `pallet` FK, `movement_type` (`LOAD`/`UNLOAD`), `from_location`, `to_location`, snapshot of pallet number/product/qty, `performed_by`, `created_at` | append-only (no update/delete endpoints); `PROTECT` on pallet |
| `Shuttle` | `identifier` (unique), `status`, `battery_percent`, `current_location`, `last_task`, `total_moves`, `updated_at` | CHECK battery 0–100 |
| `OccupancySnapshot` | `date` (unique), `occupied`, `capacity`, `is_synthetic` | CHECK occupied ≤ capacity |
| DRF `Token` | one token per user | revoked on logout, password reset and deactivation |

**Roles** are a fixed enumeration rather than a table. Every permission rule in the code is written against these
three values, so a role created at runtime would have no meaning. Roles are still stored per user, assigned through
the API and enforced by a database CHECK.

**Unloaded pallets are kept.** Their `status` becomes `UNLOADED` and their `location` is cleared, so the audit trail
and pallet details stay available. A pallet number is unique only among pallets **in stock**: a physical pallet can
leave and come back later under the same number.

Migrations: `0001_initial` creates the schema. `0002_create_grid_and_shuttle` is a data migration that creates the
25 cells and `SHUTTLE-01`, so `migrate` alone gives a working warehouse.

## 3. API interaction

Token authentication (`Authorization: Token …`). The token is obtained from `POST /api/auth/login/`, stored in
`localStorage`, and the user's `permissions` object comes back with it. The UI reads `permissions` to decide what to
show, so it never re-implements the role matrix. The full endpoint table is in the backend README.

Every error response has the same shape:

```json
{ "error": { "code": "location_occupied", "message": "Location C3 is already occupied.", "fields": { "location": ["…"] } },
  "detail": "Location C3 is already occupied." }
```

The UI shows `message` in an alert and maps `fields` onto the matching form inputs.

## 4. Roles and permissions

Enforced **in the backend** with permission classes (`warehouse/permissions.py`) on every endpoint. Unauthenticated
requests get 401 and forbidden ones get 403. The frontend mirrors these rules for usability only: it hides
navigation and buttons, and `RequirePermission` routes forbidden pages to `/unauthorized`.

| Capability | Admin | Auditor | Technician |
|---|---|---|---|
| View warehouse, inspect pallets, dashboard | ✔ | ✔ | ✔ |
| Load / unload | ✔ | ✘ | ✔ |
| View shuttle (read-only) | ✔ | ✔ | ✔ |
| Edit shuttle | ✔ | ✘ | ✘ |
| Auditor dashboard (history) | ✔ | ✔ | ✘ |
| Create users, set passwords, assign roles, deactivate | ✔ | ✘ | ✘ |

Passwords follow one policy everywhere (`accounts/validators.py`): **12–128 characters, no whitespace**, applied to
users created or reset through the API (together with Django's common-password and numeric-only checks) and to the
three `EVAL_*` passwords read by `seed_demo`, which also requires the three to differ.

Safeguards: an admin cannot deactivate or demote their own account, and there must always be at least one active
admin. Deactivating a user or resetting their password deletes their tokens, which signs them out at their next
request (within one polling interval).

## 5. Warehouse workflows

**Loading** (`POST /api/pallets/load/`):

1. The serializer validates the input format.
2. A transaction opens and the target location row is locked (`SELECT … FOR UPDATE` on PostgreSQL; on SQLite the
   transaction takes the write lock up front with `BEGIN IMMEDIATE`).
3. It checks that the location exists, is not A1 and is free, and that the pallet number is not already in stock.
4. It creates the `Pallet` with status `STORED` and the location set. This is "palletised at A1, then moved".
5. It writes a `LOAD` movement **A1 → location**.
6. It updates the shuttle (position, last task, move count) and upserts today's real occupancy snapshot.
7. The transaction commits, and the API returns 201 with the pallet.

**Unloading** (`POST /api/locations/<code>/unload/`, optional `pallet_number` guard): the same locking applies. The
pallet goes from `STORED` to `UNLOADED` with its location cleared, so the location is free. An `UNLOAD` movement
**location → A1** is written, then the shuttle and snapshot are updated. There is no separate "clear the tray"
step: once the pallet is back at A1 it is out of stock. The `pallet_number` guard prevents unloading a *different*
pallet if the location changed while the confirmation dialog was open; that case returns 409 `pallet_mismatch`.

## 6. Validation

| Field | Rule (enforced in the API; mirrored in the dialog) |
|---|---|
| Pallet number | required, 1–32 chars `[A-Za-z0-9._-]`, starts alphanumeric; not already in stock (case-insensitive) |
| Barcode | required, 6–32 chars `[A-Za-z0-9-]`, no spaces |
| Product name | required, non-blank, ≤ 120 chars |
| Quantity | required whole number 1–100 000 |
| Destination | `A`–`E` + `1`–`5`, not A1, currently free |

The client-side checks give instant feedback. The server checks are authoritative and also covered by unit tests
(`warehouse/tests.py::LoadTests`).

## 7. Error handling

- **API:** a custom DRF exception handler gives every error the envelope shown in §3. Business conflicts return 409
  with a specific `code`, validation errors return 400 with `fields`, and auth errors return 401/403.
- **UI:**
  - Forms show field errors inline and the server message in an alert. The dialog stays open so input is not lost.
  - Network failures show "Cannot reach the warehouse server".
  - Live pages keep the last good data and turn the live badge red ("Connection problem") while requests fail.
  - A 401 on any request clears the session and returns to login.
  - Unknown routes show a Not-found page.

## 8. Concurrency

The scenario to prevent is two operators loading into the same free location, or loading the same pallet number,
at the same moment. Three layers handle it:

1. **Row lock / write lock inside one transaction** serialises competing operations on a location.
2. **Database constraints** form the final guard: the OneToOne `location` and the partial unique index on
   `lower(pallet_number)` for stored pallets. If two requests somehow both pass the checks, the second insert raises
   `IntegrityError`. The service turns that into **409 `concurrent_conflict`**, so the result is never a 500 or two
   pallets in one location.
3. **The UI** re-validates against the latest polled grid. If the chosen destination is taken while the dialog is
   open, it shows "(no longer free)". Unload carries the expected pallet number.

`ConcurrencyTests.test_simultaneous_loads_same_location` fires two threads at the same location: one gets 201 and the
other 409. It passes on SQLite and PostgreSQL. The Playwright test "loading into an occupied location is rejected"
covers the same race from the UI.

**Cross-session freshness:** every live page polls its endpoint every **2.5 s**, and also immediately when the tab
regains focus, so another session's changes appear in under 5 s. A Playwright test asserts this with a 5-second
timeout.

## 9. Historical chart definition

The auditor dashboard plots **one point per UTC calendar day for the 7 days ending today**:

| Source | Meaning |
|---|---|
| `live` | **Today.** Computed from current stock at request time, so it always matches the current statistics. |
| `recorded` | A real end-of-day value. Every load or unload upserts that day's `OccupancySnapshot` (`is_synthetic = false`) with the occupancy after the operation, so the stored value is the occupancy after the last operation of the day. |
| `synthetic` | Demo values created by `seed_demo` for days **before the system was in use**, flagged `is_synthetic = true`. The value is derived only from the date, so it is reproducible across machines and runs. Shown as hollow points and labelled "Synthetic demo data". |
| `carried_forward` | A past day with no snapshot. Occupancy only changes through operations, so the last known value still applies. |
| `no_data` | No information before this day; the point is left empty. |

Free capacity is `24 − occupied`, and the percentages are relative to 24. Synthetic rows never overwrite real ones,
and real operations always replace a synthetic row for the same day. Synthetic data therefore cannot be mistaken for,
or hide, operational history. `history_definition` in the API response carries this explanation and the UI displays
it.

## 10. Assumptions

- The grid is A–E (columns) × 1–5 (rows), drawn with row 1 at the top. "A1 conceptual return" means the unloaded
  pallet is out of the system; no extra tray-clear step is needed.
- Barcode format: alphanumeric with hyphens, 6–32 characters. No symbology checksum is enforced, because real
  pallet labels (EAN-13, SSCC-18, internal codes) vary.
- A pallet number may be reused after its pallet leaves the warehouse.
- A single shuttle exists. Its battery and status are set by admins; it is not simulated.
- Shuttle status is visible to all three roles; only admins can change it.
- Days are UTC calendar days.

## 11. Trade-offs

| Decision | Alternatives considered | Why |
|---|---|---|
| Polling every 2.5 s | WebSockets / SSE (Django Channels) | Meets the 5 s requirement with no extra infrastructure and works on free hosting that sleeps; the cost is a small constant load. |
| DRF token auth in `localStorage` | Session cookie + CSRF, JWT | Simple across two origins (no third-party-cookie issues). An HttpOnly cookie would be more XSS-resistant. |
| Roles as an enum | `Role` table / Django groups | The permissions are code, not data, so a fixed enum avoids roles that nothing enforces. |
| Soft "unloaded" pallets | Delete on unload | Keeps an audit trail and pallet history; the partial unique index still lets numbers be reused. |
| Mantine component library | MUI, shadcn/ui | Accessible components, native-select support (reliable for automation), small setup. |
| Native `<select>` for destination and role | Custom combobox | Accessible, mobile-friendly and easy for tests and evaluators to drive. |
| Render (free) | Vercel/Netlify + Neon | Render's free plan covers a web service, a static site and PostgreSQL without a payment card (checked Nov 2026), so one Blueprint deploys everything. Neon is a drop-in alternative via `DATABASE_URL` if a database must outlive Render's 30-day free Postgres. |
