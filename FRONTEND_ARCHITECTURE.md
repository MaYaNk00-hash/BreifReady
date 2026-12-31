# BriefReady — Arctic Pearl frontend architecture
**Scope:** Phase 1 local prototype; pre-event work must remain disclosed. No marketplace, payment processing, certified legal signatures or hosted production claims.

## Delivery pipeline
1. Freeze verified API/domain contracts and appearance preference.
2. Split UI primitives, feature screens and application orchestration; keep draft state at the app boundary.
3. Introduce dashboard, project directory and an explicit project workspace with staged navigation, meaningful empty states and Arctic Pearl styling.
4. Connect all existing backend actions. Client/freelancer roles come from the server, never a front-end role switch.
5. Validate real browser paths with isolated accounts, source quotes, edits, version approval, change estimate, delivery, notice and audit history.
6. Regression: unit tests, production build, HTTP workflow, desktop and mobile views.

## Component and data flow
```mermaid
flowchart LR
  A[Browser user] --> B[App shell and navigation]
  B --> C[Dashboard / project directory]
  B --> D[Brief reviewer]
  B --> E[Private project workspace]
  E --> F[Clarification]
  E --> G[Agreement / version approvals]
  E --> H[Scope change impact]
  E --> I[Delivery / notices / activity]
  C & D & E --> J[Client API service]
  J --> K[POST /api/action]
  K --> L[Zod validation / session / project membership]
  L --> M[Review rules / optional model]
  L --> N[Version and role-aware domain rules]
  N --> O[(SQLite transaction)]
```

- `app/page.js`: application controller, shared draft state and action sequencing.
- `app/components/ui.js`: SVG icons, form fields, badges and headings.
- `app/components/shell.js`: layout navigation, auth dialog.
- `app/features/review.js`: intake, evidence review, editable brief, checklist and questions.
- `app/features/projects.js` provides the brief preview, account controls and searchable project directory.
- `app/features/portfolio.js` is available after login. Signed-in accounts use their own project summaries from the list action. The summary filters apply to project rows. Deadlines and milestone totals cover open projects, while recent updates also include closed projects.
- `app/features/workspace.js`: clarification, agreement, changes, delivery, notices and audit.
- `app/services.mjs`: API transport and presentation-only functions.
- `app/globals.css`, `arctic.css`, `workspace.css`, `portfolio.css`: base, appearance tokens, Arctic Pearl glass and module layouts.
- `app/api/action/route.js`, `lib/review.mjs`, `lib/domain.mjs`, `lib/actions.mjs`, `lib/store.mjs` implement the API, permissions and storage.

## Screen map
| Screen | Freelancer | Client |
|---|---|---|
| Public site | Product screenshots and feature, pilot, help and policy pages | Same public information |
| Signed-in brief reviewer | Paste, analyze, verify exact evidence, edit and copy | Same reviewer |
| Dashboard / Projects | Own requests, private projects, status and search | Joined projects, status and search |
| Clarify | Invite client, record/add answers to proposed scope | Join invitation, answer questions, propose additions |
| Agreement | Customize terms and approve exact version | Propose/approve/reject same version |
| Scope changes | Classify, estimate, propose a new version | Review impact and negotiate/approve |
| Delivery | Create and submit milestones, record notice | Accept/request corrections, acknowledge notice, close project |
| Activity | Review recorded actions | Same member-only history |

## Security and state
All member checks, version hash validation, approval rules and transaction boundaries are on the server. Drafts are in memory until saved/proposed. Server errors remain visible and controls recover; a busy/reload gate prevents concurrent edits being silently overwritten. Explicit price/date/terms are human input, not fabricated by model.

## Planned deployment (not implemented)
Move persistence to relational Postgres/Supabase and replace local session system with reviewed managed authentication and row-level security. Retain API contracts, transactional dual approvals, expiring invite hashes and append-only change history. Configure retention/deletion, deployment secrets, HTTPS, audited authorization and real user testing before commercial use.

## Existing API contracts

All operations use JSON `POST /api/action`; authenticated actions require the server-set HttpOnly session cookie. Errors return `{error}`; successful project mutations return `{project}` (except calculate-impact and authentication).

| Feature | Actions | State change |
|---|---|---|
| Public intake | analyze | Returns source, records, exact evidence and dependency candidates |
| Account | signup, login, me, logout | Cookie-backed local session |
| Project directory | list, get, create | Member-only summaries/full project; create stores review and draft artifacts |
| Invitation | invite, join | One-use expiring invitation, client membership |
| Clarification | clarify | Appends sourced answer and audit event |
| Terms | propose, approve | Pending version; exact ID/hash and two-party approval activate it |
| Change impact | impact, change | Preview human estimate; proposal creates new pending version |
| Delivery | addMilestone, milestone, close | Freelancer submits; client accepts/corrects and closes |
| Notice | notice, ack | Append notice and other participant acknowledgment |

Workspace refresh reloads authoritative state on demand; there is no websocket/live push yet. Draft inputs are not auto-saved, and changing projects clears project-specific drafts to prevent mixing client data. All user data in the verification report is synthetic.
