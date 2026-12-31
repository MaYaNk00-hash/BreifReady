# Application architecture

![BriefReady architecture](architecture-v1.svg)

The application is a modular monolith, not a set of redundant microservices. Browser components are separated from the server API by request contracts. The server independently checks identity and roles, and each project write occurs inside a database transaction. PostgreSQL locks the project row; SQLite serializes operations in its local process. The revision is compared before writing. A concurrent modification returns 409 and never clobbers the other participant's change.

## Repository layout

- app/page.js — screen orchestration and session state.
- app/components — reusable accessible shell, controls and theme picker.
- app/features — independent review, project directory, project workflow views.
- app/api/action/route.js — HTTP response/auth cookie boundary.
- app/api/health — isolated liveness and readiness routes.
- lib/actions.mjs — use-case contracts, validation and authenticated transaction orchestration.
- lib/review.mjs and dependencies.mjs — evidence-based reviewer and domain dependency suggestions.
- lib/domain.mjs — version hashes, roles, changes, milestone and closure logic.
- lib/store.mjs — SQLite and PostgreSQL repository adapters.
- lib/auth.mjs — Supabase identity/recovery identity provider interface.
- db/ — base schema, PostgreSQL policies and immutability trigger, SQLite trigger.
- scripts/ — migrations, local persistence, backup, production packaging and test gates.
- infra/ — local database init and PostgreSQL backup helper.
- test/ — unit, provider contracts, HTTP, concurrency, storage, PostgreSQL and browser tests.

## Data relationships

```text
br_accounts 1 ───── N br_sessions
      │
      ├── freelancer_id ──┐
      └── client_id ──────┤
                     br_projects 1 ─── N br_records
                           │           ├─ clarifications
                           │           ├─ immutable version contents + status/decisions
                           │           ├─ milestones
                           │           ├─ notices
                           │           └─ immutable history
                           ├─ original review JSON and unapproved draft outputs
                           ├─ revision, active/pending version pointer
                           └─ pending invite hash and expiry
br_rate_limits: persistent counters; br_schema_version: migration marker
```

Project accounts, sessions, projects, records and rate limits are independent indexed rows; the records' structured bodies are JSON text for consistent domain serialization across both DB engines. Each history item is independently persisted, stable and append-only. PostgreSQL policy denies access without actor context; the trusted server establishes context after verifying the opaque session. Invites use a one-use hash and expire in seven days. The browser never has a database connection. The app role cannot delete project records. DB administrators remain privileged.

## Workflow states

Anonymous request → source review → private project → client join → clarification → pending scope proposal. Both roles approve the exact immutable proposal to activate it; rejecting keeps the previous active version. A change request based on the active version produces another pending version with a human-led classification and estimates. Delivery milestones move planned → review → accepted/correction. Only the client can confirm closure if every milestone is accepted and no scope version is pending.

Rule-based analysis is intentionally conservative; model suggestions never authorize actions or create confirmed facts. Model failure preserves the original and produces an explicit fallback. The system records project acceptance, not legally qualified electronic signatures.
