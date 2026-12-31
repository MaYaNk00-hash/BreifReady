# BriefReady v1 — release verification

Date: 29 December 2026. All test inputs and accounts are synthetic. Tested via the standalone Next.js production server, not a deployment. Source was copied from the earlier disclosed prototype; all changes and assistance must be accurately attributed.

## Results

| Gate | Actual verification | Outcome |
|---|---|---|
| Baseline | Original test suite before changes | 47/47 passed |
| Unit / contracts | Domain rules, evidence and ambiguity fixtures, frontend renderers, mocked Gemini and Supabase Auth including recovery, storage migration/backup | 60/60 passed |
| Build | Next.js production compilation, standalone static assets and schema packaging; separate clean install of production dependencies then build | Passed |
| SQLite API | Full golden workflow with 3 accounts; exact-version approvals; ₹30k to ₹38k change; rejection, repeat, milestone, notice, closure | Passed |
| SQLite security | 31 real HTTP assertions (CSRF, request bounds, JSON, access, forged evidence, invite revoke/replay, stale and concurrent writes, logout, export) | Passed |
| PostgreSQL API | Same golden workflow and 31 security assertions against real PostgreSQL 17.12 | Passed |
| RLS and persistence | Restricted non-owner role with no bypass, anonymous browser role denied, cross-actor database access denied; immutable history; restart and session/project verification | Passed |
| Browser | Actual Chromium across SQLite and PostgreSQL; 2 account flow incl. export, all project screens, glass palette persistence, reduced motion and responsive UI at 320/390/768px | Passed |
| Recovery | Synthetic legacy import, copy integrity and reopen from SQLite backup | Passed |
| Dependency audit | npm audit --omit=dev returned 0 reported vulnerabilities on the resolved production dependency graph at verification time | Passed |

## How to reproduce
```bash
npm ci
npm test
npm run build
npm run test:system
npm run test:postgres
# Optional browser suite on both databases:
RUN_BROWSER=1 PG_BROWSER=1 npm run test:all
```
For PowerShell set $env:RUN_BROWSER="1"; $env:PG_BROWSER="1" first. Install Playwright Python and Chromium for the optional visual gates (see README).

## Remaining external validation
- Docker Engine was not installed in the execution environment. Dockerfile/Compose configuration and shell scripts were reviewed; standalone server and clean production dependency build were actually run, not the container image.
- No live Supabase project or Gemini key was supplied. Provider contracts, failure cases and consent gating were mocked; hosted email, recovery, TLS ingress, real inference and deployment must be exercised with authorized test credentials.
- No complete third-party penetration test, capacity benchmark, production incident/retention policy, real customer evaluation or payment/signature integration is claimed.
- Managed PostgreSQL backup/restore runbook and pg_dump helper are included; actual managed restore was not performed. SQLite backup and restore-copy checks passed.
