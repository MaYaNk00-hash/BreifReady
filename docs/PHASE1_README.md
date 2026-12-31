# BriefReady — Phase 1 prototype

A working requirements-review and two-party scope-control web application. Built with Next.js 16, React 19, Zod, Node.js 24, SQLite and custom responsive CSS. The code is a disclosed pre-Round-2 prototype started on 27 Dec 2026 with significant AI assistance; do not represent it as work first completed in a later official event build window.

## Run in VS Code

1. Install Node.js **24+**.
2. Extract the ZIP, open the `briefready-phase1` folder in VS Code.
3. Open a terminal and run:
   ```bash
   npm ci
   npm run dev
   ```
4. Open http://localhost:3000. Paste a client request or use the example.
5. Create an account (local SQLite, no external identity provider required). Create a project, generate a client invite, copy it, and open that URL in a separate browser profile or private window. Create a separate client account and accept invite.
6. Both accounts can see the same project. Record clarifications, propose scope/terms, both approve the same exact proposal, assess changes, sign off milestones and record closure/notice.

Optional Gemini: copy .env.example to .env.local and set GEMINI_API_KEY. Enable the optional analysis checkbox only for text you are authorized to send to Google. No key is required for the built-in rule-based reviewer; without it, the interface explicitly reports fallback mode. The live Gemini provider path has not been verified with a real key.

## Commands

- npm test — pure engine/unit tests.
- npm run build — production compilation.
- npm start — start the built app.
- With the app running: TEST_URL=http://localhost:3000 node test/integration.mjs (or Windows PowerShell: `$env:TEST_URL="http://localhost:3000"; node test/integration.mjs`).
- Browser smoke test (optional): Python + Playwright and Chromium, then set TEST_URL and run `python test/browser.py`. The test creates synthetic accounts/projects. Use a disposable DB for tests, e.g. set BRIEFREADY_DB=./data/test.sqlite before starting.

## Implemented
- Anonymous evidence-backed requirement reviewer: statuses, exact source offsets, ambiguity, missing decisions, dependencies, editable copyable brief/checklist/questions.
- Optional Gemini suggestions; exact source evidence validated, uncertain suggestions remain unconfirmed.
- Local private project accounts, hashed passwords, expiring single-use invite, server-side project membership.
- Client clarifications tied to requirement IDs; original text retained; answers can be copied to a draft scope.
- Editable agreement fields, version hash and two distinct approvals; rejected or superseded versions do not change active scope.
- Change classification, rule-based dependency impact, user-entered cost/date estimates, approval and immutable snapshot history.
- Milestone progress/acceptance, project closure, termination notice/acknowledgment.
- Responsive interface, no unnecessary marketplace or billing modules.

## Important limitations
This is a functional local prototype, not a production SaaS. The rule engine uses conservative patterns and a small web/software domain checklist, so human review is mandatory; not general semantic validation. Client clarifications are separately sourced and must be manually included in the next pending version. User-input estimated dates and amounts are not AI predictions. No notification delivery, electronic signature certification, contract enforceability guarantee, payment processing, production hosting or user research is claimed. SQLite stores a small serialized transactional state; move to relational Supabase PostgreSQL with Auth and RLS for production, monitor/audit security, add full recovery and retention controls, configure HTTPS secure cookies. No credentials, database or installed dependencies included.

See BUILD_PLAN.md for implementation gates, constraints and test discipline; TEST_RESULTS.md for actual verification.

### Glass workspace UI revision
See `UI_PIPELINE.md` for the design and verification sequence. For responsive motion tests against a running local server, run `python test/motion.py` with Playwright installed; optionally set `TEST_URL` and `CHROMIUM_EXECUTABLE`. The same backend, API and SQLite format are retained.

## Arctic Pearl frontend
Arctic Pearl is the only appearance. See `app/arctic.css` for styles and `test/arctic.py` for preview and layout checks. Separate dashboard, brief reviewer, project directory and private workspace modules support the complete Phase 1 client/freelancer prototype. See `FRONTEND_ARCHITECTURE.md` and `docs/frontend-architecture.svg` for system structure and API map. The full flow can be exercised via `test/browser.py` with Playwright and Chromium; use separate accounts and refresh project state after another participant takes an action.
