# BriefReady v1: phased release gates

The base source was copied rather than overwritten. These gates preserve the existing user-facing workflow and add tested infrastructure. This is a standalone continuation, not a clean hackathon entry.

| Phase | Deliverable | Gate |
|---|---|---|
| 0. Baseline | Preserve Arctic Pearl source; audit scope and tests | 47 baseline tests before changes |
| 1. Data | Relational DB tables, project record history, SQL migration, persistence | SQLite migration and verified backup; real PostgreSQL schema/transaction tests |
| 2. Security and identity | Request validation, CSRF, cookie/session storage, membership, RLS, invite revocation, provider adapter | HTTP negative tests, restricted DB role, direct browser role denial, concurrent/stale updates, provider mock tests |
| 3. Core workflow | Review and editable artifacts; clarify, approve, change, deliver, close | Unit and full end-to-end Golden Scenario |
| 4. Frontend | Preserve Arctic Pearl, integrate auth states, conflict handling and export | Actual browser two-account flow; responsive palette and motion checks at 320/390/768px |
| 5. Infrastructure | Standalone build, health routes, Compose, SQL migrations, CI, backup tooling | Real local production server and restart checks; static container config review; hosted setup outstanding |
| 6. Release | Clean source archive, instructions, report and screenshot proof | Re-run all gates, exclude secrets, DB and generated caches, hash archive |

See TEST_RESULTS.md for observed pass/fail results. The actual live hosted environment is not implied by any passing local gate.
