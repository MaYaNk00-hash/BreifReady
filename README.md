# BriefReady · Arctic Pearl pilot

[Setup and migration](docs/SETUP.md) · [Before and after](docs/SCREENS.md) · [Verification report](docs/VERIFICATION.md) · [Intake mapping](docs/INTAKE.md)

The December 31 revision separates the public website from private, role-aware workspaces. Earlier release notes and screenshots below describe prior builds.

> **v1.2 release hardening (30 Dec 2026):** see RELEASE_V1.2.md for fresh verification and external launch blockers. This is an independent product release candidate, not hackathon eligibility evidence.

# BriefReady v1.1 — pilot candidate

**Local technical release passed; not yet public-sale ready.** See COMMERCIAL_READINESS.md for the decision, checked scope, launch blockers and a pilot plan.

An independently developed, disclosed continuation of the Arctic Pearl prototype first built 27–28 December 2026. **This is not a fresh hackathon-window build.** Do not represent the previous code, data, AI assistance or these incremental changes as work first created during a later judging window. See the organizer's rules and disclose prior components and actual contributions.

BriefReady is a two-party freelancer/client requirements and scope management system. It takes an original request, extracts evidence-backed requirements, highlights ambiguities and missing decisions, creates editable brief/checklist/questions, and lets both parties agree on exact scope versions, evaluate changes, manage delivery milestones and record handover/closure.

## Quick start (VS Code, Windows/macOS/Linux)

Requirements: Node.js 24+ and npm. No API key, account or database server is needed for the local demo.

```bash
npm ci
npm run full-dev
```

Run `npm ci` once for a fresh checkout. From the project root, `npm run full-dev` starts the frontend and backend API together at http://localhost:3000. SQLite initializes on first use. Press Ctrl+C to stop both.

Open http://localhost:3000. Explore the public website, then create a synthetic local account. Choose **Start a brief review**, paste a permitted request, analyze it and name your private project. Invite a second account using the invite URL in another browser profile/incognito window. Start from the Clarify view, propose an agreement, both approve its exact version, review a change, submit/accept a milestone, then record closure.

Local data is in `data/briefready-v1.sqlite`, ignored by Git. It is not inside the build directory.

```bash
npm test
npm run build
npm start
```

The production compilation packages a standalone server plus database schema and static assets. Local start is bound to 127.0.0.1. Use `BR_HOST=0.0.0.0` only behind an appropriate firewall/proxy. If choosing a nondefault port, adjust APP_ORIGIN. The local demo uses password-hashed accounts and opaque sessions; it does not send email.

## Full stack and infrastructure

| Component | Implementation |
|---|---|
| Frontend | Next.js App Router, React, Arctic Pearl responsive UI; keyboard/reduced-motion support |
| Backend | Typed Zod request contracts; server-only actions; modular domain, reviewer, DB, auth and HTTP modules |
| Persistence | Relational SQLite demo or PostgreSQL (tested on real PostgreSQL 17); individual accounts, sessions, projects and project records; DB transactions and stale-revision protection |
| Authentication | Local demo scrypt/opaque sessions; configurable hosted Supabase Auth (email verification and password recovery) |
| Project authorization | Server membership check on every read/write; restricted database user and PostgreSQL RLS; one-use hashed invitations; approval by exact hash and both roles |
| AI | Conservative deterministic reviewer; optional Gemini server adapter with consent, exact evidence check and failure fallback |
| Infrastructure | Standalone container, Docker Compose local PostgreSQL, SQL migrations, liveness/readiness routes, CI release gates and backup scripts |
| Testing | Node unit/contract tests, actual HTTP and browser tests with synthetic accounts, real restricted PostgreSQL tests, SQLite migration/backup tests |

## Docker Compose (local PostgreSQL)

Docker and Compose are needed on your machine for this optional local setup. Copy `.env.example` to `.env` and set two distinct randomly generated URL-safe passwords (hex is easiest). Leave AUTH_MODE=local. Do not copy production Supabase credentials into this local setup.

```bash
node -e "console.log(require('node:crypto').randomBytes(24).toString('hex'))"
# Run twice and save distinct values as POSTGRES_PASSWORD and BR_APP_PASSWORD.
docker compose up --build -d
docker compose ps
docker compose logs -f app
```

Open http://localhost:3000. The database is on an internal network; app listens on loopback only. The init SQL creates a restricted role and enables row policies. Existing database volumes are not re-initialized automatically; run migrations deliberately. `docker compose down` stops containers but retains the DB volume. **Do not use `down -v` unless you intend to delete local data.**

Docker packaging/Compose definitions are provided; Docker daemon execution was not available in the build environment. The standalone server and the real PostgreSQL 17 flow were tested directly.

## Hosted deployment (Supabase PostgreSQL + Auth + HTTPS)

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for precise setup, least-privilege role, migration, platform environment, health checks, recovery and release checklist. Hosted production also requires a monitored SUPPORT_EMAIL, verified TLS database connection, and HTTPS origin. The necessary hosted credentials are not included. Hosted deployment and live model/provider verification are separate from local tests. No real payment processing or certified e-signature is implemented; this is a record of acceptance and project scope, not legal advice.

## Design, verification, and workflow

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — system diagram, data model, trust boundaries.
- [docs/API.md](docs/API.md) — action contracts and example workflow.
- [RELEASE_PLAN.md](RELEASE_PLAN.md) — phased implementation and test gates.
- [TEST_RESULTS.md](TEST_RESULTS.md) — actual release checks and blockers.
- [BUILD_PLAN.md](BUILD_PLAN.md) — original scope and golden scenario.
- [FRONTEND_ARCHITECTURE.md](FRONTEND_ARCHITECTURE.md) — original Arctic Pearl layout.
- [docs/PHASE1_README.md](docs/PHASE1_README.md) — preserved earlier prototype documentation.

```bash
npm run test:all
# Optional UI gates: pip install -r test/requirements.txt; python -m playwright install chromium
# Bash:
RUN_BROWSER=1 PG_BROWSER=1 npm run test:all
# PowerShell:
$env:RUN_BROWSER="1"; $env:PG_BROWSER="1"; npm run test:all
```

Embedded PostgreSQL tests require a non-root account and local TCP loopback. They spin up a disposable PostgreSQL cluster using a development-only binary; no existing database is modified. Use `CHROMIUM_EXECUTABLE` if an installed Chromium binary is preferred.

## Source and data safety

No actual database, credentials, personal project data, sessions, installed packages, or build caches are shipped in the source ZIP. Export a project privately from its workspace; backups are sensitive. Existing database users can migrate a legacy SQLite state to a fresh SQLite file with `node scripts/import-legacy.mjs OLD_DB NEW_DB`; sessions and old invite links are intentionally invalidated. The earlier file is not modified. A migration to Supabase Auth must separately reconcile verified provider identities; don't copy local passwords to a hosted account.

Potential future features (not in the agreed core project): marketplace, invoicing/payment settlement, external notifications, payment billing/subscriptions, collaborative real-time editing, multi-party organizations, legally qualified signatures, independently measured model accuracy, load/security audits. These are not claimed complete.

## What changed in v1.1

- Expanded 40 realistic regression scenarios plus 16 adversarial cases; explicit currency abbreviations, invalid dates, conditional phrases, compound exclusions, conflicting details and source bounds. Rules remain mainly English-language software patterns; optional AI remains proposed evidence only.
- Any reviewer can add an exact source-backed candidate. Shared answers preserve verbatim wording plus rule-based evidence; selected answers are bound to an immutable agreement version and become agreed only after both approve it.
- Pending version comparison shows added and removed scope and changed terms. INR/USD/EUR/GBP are supported without automatic conversion. Bundled exclusions cannot be silently deleted on a partial match; explicitly review and edit scope.
- Milestones can carry acceptance criteria, delivery evidence and correction notes. Unaccepted milestone cancellation requires the other party's decision. A new approved scope needs an accepted milestone bound to that version before final closure. Early termination requires notice acknowledgment and distinct exact-notice approval by both participants; records obligations, not legal enforcement.
- Account summary, project JSON export, revoke all BriefReady sessions, support contact, data-handling explanation, fragment-only new invite links and private-state cleanup. SQL source/history immutability and consistent/delta storage added. Hosted model requests require sign-in and have per-account and global usage budgets.
- Extended acceptance, security, performance smoke and real PostgreSQL/browser regression cases. These are local/synthetic tests, not customer validation or an independent security audit.

The product is suitable for a controlled staging demonstration and testing. Public charging should wait until the hosted Auth/model/TLS/backups and the paid-pilot support/privacy/contract process are verified. No billing integration was added because payments and subscription billing were outside the agreed product scope.

## Optional Gemini analysis

Set `GEMINI_API_KEY` in the project root's ignored `.env.local` or the server environment, then restart `npm run full-dev`. Keep `.env.example` blank for credentials. The optional `GEMINI_MODEL` selects the model for the installation. No key belongs in the browser, project rows or a public variable.

Run `npm run check:gemini` to send one synthetic request using the server configuration. It consumes provider quota. To use AI in the app, sign in and open Brief reviewer, paste an authorized request, select the Gemini sharing checkbox and analyze. Only the current source text is sent. Editing the text clears consent. The Rules + Gemini label means the provider returned a usable response. Suggestions require human review, and unavailable providers fall back to built-in rules. Daily account and global limits are configured through AI_ACCOUNT_LIMIT and AI_GLOBAL_LIMIT.
