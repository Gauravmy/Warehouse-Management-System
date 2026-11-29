# Warehouse Management System

A web application for operating a **5 × 5 automated shuttle warehouse**. Columns **A–E**, rows **1–5**; **A1 is the
transfer point** where pallets enter and leave, and the other **24 locations each hold exactly one pallet**.
Technicians and admins load and unload pallets, auditors inspect stock and a seven-day occupancy history, and admins
manage users. The UI refreshes every 2.5 seconds, so changes from other sessions appear within five seconds.

| | Repository | Stack |
|---|---|---|
| Frontend (this repo) | https://github.com/Gauravmy/Warehouse-Management-System | React 18, TypeScript, Vite 6, Mantine 7, Recharts, Playwright |
| Backend API | https://github.com/Gauravmy/warehouse-management-api- | Python 3.11, Django 5.1, Django REST Framework, SQLite / PostgreSQL |

**Hosted demo** (status: _deployment pending – see below; this table is updated once verified_)

| | URL |
|---|---|
| Frontend | https://gauravmy-wms-ui.onrender.com |
| Login | https://gauravmy-wms-ui.onrender.com/login |
| API | https://gauravmy-wms-api.onrender.com |
| API health | https://gauravmy-wms-api.onrender.com/api/health/ |

Hosted on Render's free plan: the API sleeps after 15 minutes without traffic, so the **first request can take
about a minute** while it wakes up. Demo usernames are `admin`, `auditor` and `technician`; the hosted passwords are
shared privately with the reviewers and are not in this repository.

More detail: [`DESIGN.md`](DESIGN.md) (architecture, data model, workflows, concurrency, history definition) and
[`AI_USAGE.md`](AI_USAGE.md) (how AI tools were used).

---

## Features

- **Warehouse map**: a 5 × 5 grid with green **Free** and red **Occupied** cells, each with a text label as well as
  colour, and a striped blue **A1 transfer point**. Selecting a cell shows the pallet's details.
- **Load dialog**: pallet number, barcode, product name, quantity and destination (free locations only). The pallet is
  built at A1 and moved straight into storage. Validation runs in the browser and again on the server.
- **Unload confirmation**: shows the pallet, returns it to A1, removes it from stock, frees the location and records a
  stock movement.
- **Pallet details page**: the full record plus its movement history.
- **Dashboard**: live capacity, occupied/free counts and percentages, and recent movements.
- **Shuttle status**: identifier, status and battery, stored in the database and visible to every role (read-only
  for auditors and technicians). Only admins can edit them.
- **Auditor dashboard**: current statistics, the pallet list, and seven-day occupancy and free-capacity charts, with a
  table view.
- **User management** (admin): create users, assign roles, set or reset passwords, and deactivate or reactivate users.
- **Roles**: enforced by the API on every endpoint. The UI also hides controls a role cannot use and routes
  forbidden pages to an **Unauthorized** page.
- Responsive from 375 px phones to desktop.

| Role | Warehouse & pallets | Load / unload | Shuttle | Auditor dashboard | User admin |
|---|---|---|---|---|---|
| Admin | ✔ | ✔ | ✔ (edit) | ✔ | ✔ |
| Auditor | ✔ (read-only) | ✘ | ✔ (read-only) | ✔ | ✘ |
| Technician | ✔ | ✔ | ✔ (read-only) | ✘ | ✘ |

---

## Running locally

Prerequisites: **Node.js ≥ 18.18** (tested with 22.19) and **Python 3.11** for the API.

### 1. Backend (separate repository)

```bash
git clone https://github.com/Gauravmy/warehouse-management-api-.git
cd warehouse-management-api-
python -m venv .venv && . .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
export EVAL_ADMIN_USERNAME=admin           EVAL_ADMIN_PASSWORD='<choose>'
export EVAL_AUDITOR_USERNAME=auditor       EVAL_AUDITOR_PASSWORD='<choose>'
export EVAL_TECHNICIAN_USERNAME=technician EVAL_TECHNICIAN_PASSWORD='<choose>'
python manage.py migrate --noinput
python manage.py seed_demo
python manage.py runserver 127.0.0.1:8000 --noreload
```

`SQLITE_PATH`, `DJANGO_ALLOWED_HOSTS` and `CORS_ALLOWED_ORIGINS` are respected. See the backend README for every
variable.

### 2. Frontend

```bash
npm install          # also downloads Playwright's Chromium (skip with PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1)
npm start            # serves the UI on http://127.0.0.1:5173
```

| Variable | Default | Used by | Purpose |
|---|---|---|---|
| `API_BASE_URL` | `http://127.0.0.1:8000` | `npm start`, build, tests | Backend origin. Takes precedence over `VITE_API_BASE_URL`. |
| `VITE_API_BASE_URL` | – | build | Same, for static builds (`npm run build`). |
| `HOST` / `PORT` | `127.0.0.1` / `5173` | `npm start` | Where the UI is served. |
| `UI_BASE_URL` (alias `BASE_URL`) | `http://127.0.0.1:5173` | tests | Frontend origin under test. |
| `EVAL_*_USERNAME` / `EVAL_*_PASSWORD` | – | tests | Credentials of the three demo accounts. |
| `PLAYWRIGHT_JSON_OUTPUT_FILE` | `test-results/results.json` | tests | Where the full JSON report is written. |

If the UI runs on a different origin, add it to the backend's `CORS_ALLOWED_ORIGINS`.
`.env.example` lists every variable with placeholder values only. Passwords (demo accounts and users created in the
app) must be **12–128 characters with no whitespace**, and each demo account needs its own password.

Other scripts: `npm run build` (type-check and production build to `dist/`), `npm run preview`, `npm run typecheck`,
and `npm run test:install` (installs Chromium by hand).

---

## End-to-end tests (Playwright)

The tests drive the real UI and real API. **They do not start any server.** Start the backend and `npm start`
first, then:

```bash
export UI_BASE_URL=http://127.0.0.1:5173 API_BASE_URL=http://127.0.0.1:8000
export EVAL_ADMIN_USERNAME=admin EVAL_ADMIN_PASSWORD=...        # same values used for seed_demo
export EVAL_AUDITOR_USERNAME=auditor EVAL_AUDITOR_PASSWORD=...
export EVAL_TECHNICIAN_USERNAME=technician EVAL_TECHNICIAN_PASSWORD=...
npm test
```

- Browser: **Chromium**. Workers: 1, because the tests share one warehouse.
- Reporters: `list` on the console plus the full **JSON** report at `$PLAYWRIGHT_JSON_OUTPUT_FILE`
  (default `test-results/results.json`). Failure traces and screenshots go to `test-results/`.
- Each test picks free locations at run time, uses unique pallet numbers and unloads what it created, so the suite can
  run repeatedly against the same database. It needs at least 3 free locations.

| Spec | Covers |
|---|---|
| `auth.spec.ts` | Login for all three roles, wrong password, redirect to login, sign-out |
| `warehouse.spec.ts` | 25 cells, A1 transfer point, text and colour indicators, pallet info on selection, pallet details page |
| `stock.spec.ts` | Loading, unloading with confirmation, statistics update, duplicate rejection, occupied-location rejection (race with another session), invalid input (UI + API) |
| `roles.spec.ts` | Auditor read-only UI (incl. read-only shuttle) and API 403s; technician restrictions and shuttle access |
| `admin.spec.ts` | Create user → role change → password reset → deactivate (verified by signing in as that user); shuttle edit persists |
| `dashboard.spec.ts` | Auditor statistics match the API, 7-day charts and table, cross-session update within 5 s |

**Latest results**

| Suite | Command | Result |
|---|---|---|
| Playwright (Chromium) | `npm test` | **18 passed, 0 failed, 0 skipped** (local run, ≈ 1 min) |
| Backend unit/integration | `python manage.py test` | **34 passed** (SQLite) |

---

## Known limitations

- Single warehouse and single shuttle, matching the brief. The shuttle's movement is not simulated in real time: a
  load or unload updates its position, last task and move counter immediately. Battery and status are only changed
  by an admin.
- Live updates use polling every 2.5 s rather than WebSockets. This is simple and reliable on free hosting, at the
  cost of a little constant traffic.
- Days before the system was in use show **synthetic** history (marked as such in the API and UI). See
  `DESIGN.md` § Historical chart definition.
- Hosted on free plans: the API cold-starts after 15 minutes idle, and Render's free PostgreSQL instance expires
  30 days after creation, which is after the required availability window.
- The auth token is kept in `localStorage`. That is acceptable for this demo, but an HttpOnly cookie session would
  be more resistant to XSS.
- The original assignment document was not available in the development workspace. The implementation follows the
  detailed requirement list given to the developer. See `AI_USAGE.md`.
