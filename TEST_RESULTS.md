# BriefReady v1.1 — release verification

Date: 29 December 2026. All cases and accounts are synthetic. Tested through the standalone production server on a local computer, not a public deployment. Original prototype and earlier assistance are disclosed.

## Results

| Gate | Actual verification | Outcome |
|---|---|---|
| Unit and contract suite | 146 tests, including 86 more than v1's 60 | 146/146 passed |
| Realistic requirement regressions | 40 new hand-authored scenarios; v1 passed 16/40 | 40/40 passed |
| Adversarial regressions | 16 additional scenarios, six initial failures corrected | 16/16 passed |
| Production build | Next.js compile, packaged standalone assets and DB schema | Passed |
| SQLite and PostgreSQL API | Full golden workflow, 31 security + 50 commercial HTTP response checks per database | Passed on both |
| Commercial journey | Source-linked answers and exact approvals, USD terms/diffs, explicit bundled exclusion review, milestone criteria and feedback, mutual cancellation and termination, exports and revoke-all | Passed |
| PostgreSQL controls | Actual PostgreSQL 17.12 restricted non-owner role; RLS denies cross-actor reads/writes; immutable records and project source; direct browser role refused | Passed |
| Persistence | Sessions and project survive server restart, local SQLite backup integrity, import and reopen | Passed |
| Local load smoke | 97 measured requests per engine: six parallel readers (72 reads) plus 25 serial writes | SQLite p95 39 ms; PostgreSQL p95 23 ms; no errors |
| Chromium UI | Actual two-account workflow on both databases, fragment invite, linked clarifications, source candidate, agreement comparison, change, milestone evidence, export, responsive and reduced-motion checks | Passed |

The scenarios are deliberately selected regression cases, not held-out model-accuracy evaluation. Load was a local synthetic smoke test, not a throughput or SLA benchmark. SQL errors during isolation/immutability tests are expected and prove specific operations were rejected.

## How to reproduce
```bash
npm ci
npm test
npm run build
npm run test:system
npm run test:postgres
RUN_BROWSER=1 PG_BROWSER=1 npm run test:all
```
For PowerShell set $env:RUN_BROWSER="1"; $env:PG_BROWSER="1" first. Install Playwright Python and Chromium for the optional visual gates (see README).

## Remaining external validation
- No live Supabase project or Gemini key provided. Mocked contracts and local security/quotas pass; hosted email, recovery, TLS, inference and consent need authorized staging verification.
- Docker Engine unavailable; Docker configuration and shell helpers are provided, but actual container startup/build wasn't verified.
- No managed backup restore, independent penetration test, production monitoring rehearsal or real-customer evaluation performed. The earlier v1 dependency audit is recorded separately in docs/V1_TEST_RESULTS.md; verify dependencies again before launch.
- No automated billing or certified signatures. They were outside agreed scope.
- See COMMERCIAL_READINESS.md for the exact requirements traceability, launch gates and pilot validation plan.

**Verdict:** locally tested commercial pilot candidate. Not cleared for unrestricted paid public launch. Proceed to authorized staging and supervised user trials; do not charge on the strength of the local test count alone.
