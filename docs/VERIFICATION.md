# BriefReady pilot verification · 31 December 2026

## Audit and design

Reviewed the App Router, server action contracts, authentication and session handling, project membership and domain rules, both database schemas and row policies, deployment and build scripts, the release gates, browser tests and the local intake template. The baseline unit suite passed 146 tests and the production build passed. The baseline Playwright Chromium run stopped at the public dashboard's 320px overflow assertion. A separate installed Chrome system run completed and supplied the before captures. The original public dashboard showed invented project rows. The reviewer and change forms prefilled a request, title, hours and hourly rate. The directory lacked counterparty and agreement details. The account actions were embedded in the dashboard.

The revised interface uses off-white surfaces, ink text, blue actions, flat borders and short transitions that respect reduced motion. Public pages show five real screen captures from a disposable two-account project. The screenshots are labeled as examples. There are no live customer records in the public site. Signed-in views use account membership, approved versions, notices and non-cancelled milestones. An untouched request, price, currency and estimate start empty. The project list can be searched by participant or project and filtered by status and role. The client view prioritizes proposals and delivery. A provider can draft scope and submit work. Switching filters never changes authorization.

Reference review informed these choices. [Bonsai’s portal](https://www.hellobonsai.com/client-portal) emphasizes client visibility into progress and deliverables. [Linear Projects](https://linear.app/docs/projects) groups work around an outcome and dates. [ManyRequests](https://www.manyrequests.com/agency-project-management-software) connects request intake with project views and versioned review. [Basecamp’s redesign example](https://basecamp.com/projects/website-redesign-project) illustrates how a single engagement can carry updates and delivery context. BriefReady uses its own interface and original browser captures.

## Final local acceptance run

The checked environment used Windows, Node 26.13.1, npm 11.20.0, Next.js 16.5.3, Python 3.15, Playwright 1.62.0, Chromium and axe-core 4.14.1. See [setup and reproduction](SETUP.md). The final command was `npm run test:all` with RUN_BROWSER=1, AXE_PATH and AXE_STRICT=1. Exit status was 0. Browser and intake tests ran once during SQLite verification. The PostgreSQL run repeated HTTP and persistence checks.

| Check | Result |
|---|---|
| Node tests | 146 passed, 0 failed |
| Production build | Passed. Next generated 11 static pages including framework output. Standalone packaging included the schema and five product PNGs. No XLSX found in the packaged server. |
| Provider contract | Passed against a loopback mock including verification, sign-in, recovery, reset, revocation and subsequent access. No live provider was contacted. |
| SQLite and PostgreSQL integration | Both passed. Tests cover membership, one-use invitations, exact approval, rejected and accepted changes, explicit minor units, latest events, client names, session count, notification decisions, delivery and closure. |
| Security | 38 HTTP assertions per database, including cross-project denial, stale revisions, superseded-version rejection even at the current revision, replay, forged evidence, concurrent writes, logout and export boundaries. |
| Commercial workflow | 50 checked HTTP responses per database including USD comparison, linked evidence, overlap rejection, milestone removal, termination decisions and session revocation. |
| Offline intake | Four tests passed for unknown and explicit zero amounts, currencies, dates, exact wording, matching keys, duplicated rows, consent and historical decisions. The supplied workbook had one product name and zero records. No database writes. |
| Public browser | Nine routes at 320, 390, 768, 1024 and 1440 CSS pixels. Checked response codes, images, main heading, controls, legacy theme preference, sign-in link, unknown-route 404, permission failure and retry. UI 403 and 503 are simulated. The server denial rules are separately tested over HTTP. |
| Private browser | Two independent accounts, invitation, manual source addition, stale input blocking, project creation, client answer, exact scope, ₹30,000 approval, ₹8,000 change with exclusions reviewed, correction and resubmission, final delivery, project and account downloads, sign-out, reload and mixed-role filtering passed. |
| Layout and interaction | All six project stages, the reviewer and role-filtered dashboard checked at 320, 390 and 768 CSS pixels. Keyboard focus, Escape, editing and reduced motion passed. |
| Accessibility | axe-core reported zero violations on nine public routes and eleven authenticated snapshots for WCAG 2.0 and 2.1 A/AA tagged rules. This is an automated sample, not a certification. Screen-reader testing and additional device coverage remain open. |
| Load smoke | Each database received 97 requests including 72 reads and 25 writes. SQLite p50/p95 were 21/26 ms. PostgreSQL p50/p95 were 15/19 ms. These are local observations only. |
| Recovery | SQLite online backup and independent restore passed. PostgreSQL 17 restricted role, default denial, immutable history and separate cold snapshot restore passed. The expected permission errors in the PostgreSQL test are deliberate negative assertions. |
| Running app | Local HTTP 200 for /, /product, /previews/overview.png and /api/health/ready. |

During verification a test initially matched Next's route announcer as well as the application error. Scoping the check to the main region confirmed the access message and retry flow. The final run also passed the previously failing 320px check.

## Limits and release decision

The separate `npm audit --omit=dev --audit-level=high` request ended with ECONNRESET at the npm advisory endpoint. No vulnerability verdict is available. Docker was unavailable. No public deployment, production migration, real identity-provider login, real Gemini request, payment, customer import or external account change was performed. The project remains a locally verified pilot. See [launch prerequisites](SETUP.md), [data intake](INTAKE.md) and [browser evidence](SCREENS.md).
