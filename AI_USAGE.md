# AI usage disclosure

This project was built with substantial help from an AI coding agent. This file states plainly what the AI did and
what was checked.

## Tools used

| Tool | Used for |
|---|---|
| **Claude Code** (Anthropic, model Claude Opus 5.5), running in the Claude desktop app with shell, file-editing and built-in browser tools | Planning, writing almost all of the source code, tests and documentation, running the tests, fixing failures, inspecting the UI in a browser, and preparing the deployment configuration |
| npm / pip / Django / Vite / Playwright tooling | Normal build, test and dependency tooling run by the agent |

No other AI assistants, code generators or paid AI APIs were used, and the application itself calls no AI service.

## What the AI did

The developer supplied a detailed requirements prompt: the 5 × 5 grid with A1 as transfer point, the three roles,
load and unload rules, the shuttle, the auditor history, the evaluation environment variables and the repository
names. Claude Code then:

- inspected the workspace and both GitHub repositories (each held only an initial README commit, which was kept);
- designed the architecture and data model, and wrote the **Django/DRF backend**: models, migrations, transactional
  services, permissions, error handler, `seed_demo` command and 33 backend tests;
- wrote the **React/TypeScript frontend**: all pages, the grid, the dialogs, the charts, the role-aware routing and
  the polling;
- wrote the **Playwright suite** (18 tests) and the Playwright configuration (Chromium, JSON reporter, environment
  variables, no `webServer`);
- wrote `README.md`, `DESIGN.md`, this file, the backend README, the `.env.example` files and the Render Blueprint.

## Verification performed

All results below come from actual runs on the development machine (Windows 11, Python 3.11.9, Node 22.19):

- `python manage.py test`: **33 passed** on SQLite, and **33 passed** on a temporary local PostgreSQL 19 cluster.
  This includes a two-thread race for the same location (one 201, one 409).
- `python manage.py migrate --noinput` and `seed_demo` were each run twice on a fresh database at a custom
  `SQLITE_PATH`. The second seed run created nothing new, which confirms idempotency.
- `npm run build` (TypeScript strict type-check plus production build) succeeded.
- `npm test` (Playwright, Chromium) against locally running servers: **18 passed, 0 failed, 0 skipped**.
- The UI was checked visually in a browser at desktop width and at a 375 px phone width (no horizontal scrolling).
- The chart colours were run through a palette validator. The red/green pair fails colour-blind separation when the
  two colours are compared directly. They never share a chart, and every grid cell also carries a text label, so state
  is never shown by colour alone.

## Corrections made during development

These were found by the tests or by inspecting the UI, then fixed:

- `UNAUTHENTICATED_USER = None` in the DRF settings would have crashed permission checks for anonymous requests;
  it was removed.
- The SQLite test database was switched to a file, so the concurrency test exercises real locking. An in-memory
  shared cache does not.
- WhiteNoise's manifest storage was replaced with non-manifest compressed storage, so `runserver` with
  `DEBUG=false` does not fail on admin static files.
- `react-router-dom` was upgraded from 6.30 to 7.18 after `npm audit` reported two moderate advisories.
- Four Playwright failures on the first run were investigated:
  - three were test-side issues (an ambiguous locator, an off-screen toggle, and an assertion that ignored the
    correct redirect back to the originally requested page);
  - one exposed a real UX gap: a destination taken by another session while the load dialog was open vanished from
    the drop-down. It is now shown as "(no longer free)".
- Mobile layout fixes: the state label overflowed narrow grid cells, and the role badge was truncated in the header.
  A side-panel button label was also truncated at desktop width.

- After the first delivery the developer reported two requirement gaps, which were then fixed:
  - **Auditors must see shuttle status (read-only).** The first version had wrongly denied it.
  - **Passwords must be 12–128 characters with no whitespace.** This is now enforced in the API and in `seed_demo`.

  The backend tests went from 33 to 34. Backend tests and the Playwright suite were re-run and pass.

## Deployment (Render)

Claude Code also prepared and drove the deployment, using the developer's signed-in Render session in the Claude
desktop app's built-in browser:

- It wrote `render.yaml` (API, static frontend and PostgreSQL, all on free plans) and applied it as a Blueprint from
  the public repository URL.
- It read the deploy logs and diagnosed the failures. Build, migrations and the PostgreSQL connection worked from the
  first deploy. `seed_demo` refused to start because the demo passwords entered in the dashboard were too short and
  later identical; its password checks were working as intended.
- Code changes this led to: `seed_demo` trims surrounding whitespace and names the offending variables (lengths
  only, never values) in its errors.
- It regenerated three distinct 24-character passwords into a local file outside both repositories.
- **The developer, not the AI, entered the password values into Render.** The AI tooling is not permitted to type
  secrets into websites, so the developer imported the file through Render's "Import from .env" dialog. The AI
  checked only key names, lengths and distinctness inside the page, then saved and deployed.
- It verified the deployment through the logs (accounts and 6 pallets created; nothing duplicated after a restart),
  the public health endpoint, CORS from the live frontend's origin, the browser console and direct page loads.
- **Signed-in tests on the hosted site** have to be run by the developer, for the same reason: the AI does not sign
  in to non-local sites with passwords. A runner script kept outside the repositories loads the credentials locally
  and runs the Playwright suite against the live URLs.

## Remaining uncertainties

- **The original assignment document was not found** in the workspace, Downloads or Google Drive. The implementation
  follows the requirement list in the developer's prompt. Any requirement that appears only in the original document
  may be missing.
- Some details were not specified and are documented as assumptions in `DESIGN.md` §10: the exact barcode format,
  and whether pallet numbers may be reused.
- Role-based behaviour is covered by the backend tests and by the Playwright suite against local servers. On the
  hosted site, the checks the AI ran are the ones that need no sign-in (listed in the README).
- The test suites prove the behaviour they exercise. They are not a security audit.
