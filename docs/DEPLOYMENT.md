# Deployment and operations

## 1. Local and hosted profiles

Use the default local SQLite profile for demos. The Compose profile uses PostgreSQL 17 plus the same local-only authentication flow. Hosted profile uses a Supabase PostgreSQL database and Supabase Auth with a restricted direct database connection. All calls to the database and model happen server-side, never in the browser.

Create a new Supabase project or use a dedicated database after confirming the environment. Never apply this migration to unrelated production data. The br_ tables are namespaced. Migration is repeatable and uses transactions; read SQL before applying. For a live system, take a backup and test on staging first.

## 2. Dedicated Supabase setup

Confirm the project reference in Connect. Use an empty dedicated project. The URL checks cannot detect unrelated data. Back up existing installations before migrating. SQLite demo records stay local.

### Automatic setup for a fresh project

With AUTH_MODE=supabase, SUPABASE_URL and SUPABASE_ANON_KEY set, leave a single empty DATABASE_URL= line in .env.local. Put the owner Session pooler URI from Connect into .env.migrate as ADMIN_DATABASE_URL, replacing the password placeholder with the percent-encoded database password. Run `npm run db:setup` from the root. If the owner entry is empty, an interactive terminal prompts for the URI with input hidden. You can paste the Session pooler URI with its original password placeholder and enter the raw password at the second hidden prompt. This adds verified TLS by default, requires an unused role name and empty public schema apart from extensions, generates a random restricted password, migrates and updates only DATABASE_URL. Skip manual creation after success. Remove .env.migrate after verifying `npm run check:supabase`. Restart the app. If commit fails after the file update, confirm database state before retrying. Never run setup against an existing installation.

### Manual role creation

In SQL Editor check `SELECT rolname FROM pg_roles WHERE rolname='briefready_app';`. If found, stop and verify ownership and privileges. Otherwise run once as postgres.

```sql
CREATE ROLE briefready_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE
 NOINHERIT NOREPLICATION NOBYPASSRLS;
```

Use psql over verified TLS as postgres and enter `\password briefready_app` to set a fresh random 48-character alphanumeric password without putting it in SQL history. Store it in a password manager. Give the role no memberships or ownership.

### Local settings

Get the project URL and Session pooler URI from [Connect](https://supabase.com/docs/guides/database/connecting-to-postgres). Use the exact host shown. Replace the username prefix, retaining the project suffix. Get the publishable key from [Settings → API Keys](https://supabase.com/docs/guides/api/api-keys). A legacy anon JWT also works. Never supply a secret API key or service role.

Edit each setting once in root `.env.local`. Preserve Gemini and quota settings. Use HTTP cookies only on loopback. Percent-encode special password characters including dollar signs.

```dotenv
BRIEFREADY_ENV=development
APP_ORIGIN=http://localhost:3000
COOKIE_SECURE=false
AUTH_MODE=supabase
SUPABASE_URL=https://<ref>.supabase.co
SUPABASE_ANON_KEY=<publishable-key>
DATABASE_URL=postgresql://briefready_app.<ref>:<app-password>@<pooler-host>:5432/postgres?sslmode=verify-full
PG_POOL_MAX=2
```

Before running setup, enable **Enforce SSL on incoming connections** under Database → Settings → SSL Configuration. This restarts the database and disconnects clients. The verified client connection ends at the pooler. BriefReady also requires the [pooler to PostgreSQL connection](https://supabase.com/kb/troubleshooting/pg_stat_ssl-shows-ssl-false-when-connecting-via-the-connection-pooler-59edc3) to report TLS through pg_stat_ssl. If setup fails at the fresh database check, verify this setting as well as the role name and schema. For a private CA download the root certificate from Database Settings → SSL Configuration. Set `PG_CA_CERT` to the full PEM with literal `\n` between lines in a single-quoted value and remove the entire query from **both** URLs. Match the CA to the endpoint. Direct connections use `db.<ref>.supabase.co:5432` and plain usernames without the reference suffix. If certificate or backend TLS checks fail, resolve the mismatch or use verified direct connections. Never disable verification.

Create a separate ignored `.env.migrate` with the original owner URI. Use the database password saved at project creation. Keep this file out of the app runtime.

```dotenv
ADMIN_DATABASE_URL=postgresql://postgres.<ref>:<encoded-owner-password>@<pooler-host>:5432/postgres?sslmode=verify-full
```

Check for inherited shell overrides and confirm both references against Connect. Run `npm run db:migrate` from the root. Remove the migration file after success.

The script executes db/schema.sql and db/postgres.sql. SQL editor alternative: execute those two files in order after creating the role. The app role receives only needed SELECT/INSERT/UPDATE grants and session/rate-limit deletes; direct anon/authenticated table privileges are revoked. RLS project access uses server-authenticated actor ID and, only during join, a token hash. API role is trusted server code; it is not exposed as a PostgREST/browser credential. RLS is defense in depth, not protection from the database owner or a stolen app connection. Production startup/readiness refuses an owner/superuser or BYPASSRLS role.

## 3. Email authentication and verification

In [Authentication → Providers → Email](https://supabase.com/docs/guides/auth/passwords) enable Email, signups and Confirm email. Under URL Configuration set Site URL to `http://localhost:3000` for local testing and allow `http://localhost:3000/` as an exact redirect. For production use a separate project with the canonical HTTPS Site URL and exact root redirect. Configure SMTP for external recipients.

1. Run `npm run check:supabase` to check TLS, role, schema, RLS and Auth settings. Start `npm run full-dev` and visit `http://localhost:3000/api/health/ready`. Expect HTTP 200. Restart after environment changes. SQLite also returns 200, so use both checks.
2. Register two disposable accounts and confirm both emails. In ignored `.env.verify` set `TEST_EMAIL_A`, `TEST_PASSWORD_A`, `TEST_EMAIL_B` and `TEST_PASSWORD_B`. Run `npm run check:supabase -- --accounts`. This invokes server actions directly, signs in both accounts, creates one retained synthetic project for A, checks B's list and direct access, compares both actors through an independent PostgreSQL pool and signs out. Remove the test file afterwards.
3. Restart the app. In separate browser profiles confirm A can reopen the project and B cannot access it. Check password recovery with a controlled inbox.
4. For an independent local migration rehearsal run `node test/postgres-tls.mjs` with OpenSSL available.

### Vercel production settings

In [Vercel Project Settings → Environment Variables](https://vercel.com/docs/environment-variables) select Production. Mark credentials sensitive. Use a small pool with the transaction endpoint from Connect for serverless requests. Keep migrations on session or direct connections. The verified setup uses the Supabase root certificate. For the same project, take the restricted DATABASE_URL from .env.local, change only the port to 6543 and leave the URL free of query parameters. Copy PG_CA_CERT as a separate variable with the full PEM and literal \n separators, omitting the outer dotenv quotes. For another project use its own role, key, certificate and endpoint. Never upload the entire local file. Exclude ADMIN_DATABASE_URL, SUPABASE_SECRET_KEY, service-role keys and test credentials from the application environment. Use an isolated Preview database and stable preview domain. Redeploy after environment changes only with approval.

```dotenv
BRIEFREADY_ENV=production
AUTH_MODE=supabase
DATABASE_URL=postgresql://briefready_app.<ref>:<app-password>@<pooler-host>:6543/postgres
PG_CA_CERT=<full Supabase root CA PEM>
PG_POOL_MAX=2
APP_ORIGIN=https://briefready.example
COOKIE_SECURE=true
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_ANON_KEY=<publishable or anon project key>
GEMINI_API_KEY=<optional model key>
GEMINI_MODEL=<existing model>
SUPPORT_EMAIL=your-monitored-support@example.com
AI_ACCOUNT_LIMIT=10
AI_GLOBAL_LIMIT=100
```

Do not put secrets in NEXT_PUBLIC variables. The service verifies the provider's user endpoint before issuing a short-lived internal opaque cookie (at most one hour in hosted mode). Password recovery uses the Supabase email link, consumes the token from the URL fragment, verifies it at the provider, resets the password and revokes local sessions for that identity. Login was verified with preconfirmed test users. Email delivery, confirmation links and password recovery still need an end-to-end inbox test. Demo mode is deliberately different: no email, local password-hash storage, seven-day sessions. Provider revocation is not streamed into BriefReady; the app session expires after at most one hour or is explicitly revoked.

## 4. Deploy the application

**Container:** build `docker build -t briefready:1 .` and run the runtime image with the hosted environment and an appropriate TLS ingress. Container is nonroot, internal port 3000. Configure firewall/ingress so only approved traffic reaches it; terminate TLS, strip spoofable X-Forwarded-For/X-Real-IP headers, enable a verified IP header and only then opt in to TRUST_PROXY=true. Set a conservative ingress body size and rate limits. The application rejects cross-site submissions and sets private no-store API responses. The CSP excludes eval in production but allows Next's inline bootstrap; a stricter nonce-based policy needs additional infrastructure work.

**Vercel**  After deployment approval, import the source repository with Next.js settings and Node 24, configure the same environment variables and deploy to a new preview/staging environment first. Never deploy local SQLite on an ephemeral serverless filesystem. Set APP_ORIGIN to the actual preview or production URL for each environment. Use the actual environment URLs to test callback and session behaviour. Do not add owner credentials to Vercel.

**Health:** GET /api/health/live checks process liveness, GET /api/health/ready verifies configuration, DB schema and production role. Require ready before traffic. These routes expose no secrets or internal error dumps. API error logs are JSON with request ID and error class; configure retention and alarms with your host, avoid logging bodies and sensitive URL query strings (invites). Auth and analysis have DB-backed limits; hosted model calls require sign-in, are opt-in, and use per-account/global fixed 24-hour counters (defaults 10/account and 100 total; configurable up to bounded maxima). Quota rejection falls back to local rules, without sending text to the provider. Run separate provider spend caps and monitoring too; use an external ingress rate limiter too.

## 5. Backup and restore

Treat backups and exports as sensitive; encrypt at rest, restrict access, set retention, test recovery. Local SQLite uses WAL and the online backup API:

```bash
node scripts/backup-sqlite.mjs data/briefready-v1.sqlite data/backup-2026-12-29.sqlite
```

To rehearse restore, point BRIEFREADY_DB at a separate backup copy with app stopped, run health and verify only synthetic sample records. Do not overwrite a running DB. The script refuses overwrites and checks integrity.

Hosted Postgres: use managed backups and PITR appropriate to your plan. Optional helper `infra/backup-postgres.sh NEW_FILE.dump` uses pg_dump and checks archive readability. Restore into an **empty independent staging database**, with matching roles and schema policies, using provider-approved restore procedure; do not restore over production. That script requires PostgreSQL client tools; they were not installed in the test environment. PostgreSQL restart/persistence and RLS were verified directly.

## 6. Production acceptance checklist for each new deployment

- [ ] Configure actual Supabase credentials, role, migration and secure TLS connection; ready endpoint returns 200.
- [ ] Use test emails on isolated staging to confirm signup, verification, login, reset and session expiry.
- [ ] Confirm two isolated accounts, invitation, approvals, change, milestone acceptance and project export.
- [ ] Confirm user C cannot open project; anon/authenticated browser roles have no DB table privileges.
- [ ] Verify Gemini opt-in with authorized synthetic text and failure/timeout fallback; no client credentials.
- [ ] Test HTTPS secure cookie, origin rejection, deployment readiness and backup restore.
- [ ] Confirm log redaction, ingress limits, alerts, retention, privacy notice and release criteria before real customer data.

### Pilot operating procedure
Before inviting a real customer, publish accurate privacy/data-retention and service terms reviewed for the operating jurisdiction, monitor the support mailbox, prepare account-data export and shared-record retention/deletion requests, and test actual consent-based onboarding using synthetic staging data. The account summary exports identity/project index, and each project exports its shared records. Revoking all sessions only revokes BriefReady app sessions. Shared records are not automatically deleted; establish an operator procedure for requests and documented retention decisions. Do not promise compliance or legal enforceability on the basis of these tests alone.

No external deployment, purchase, or credential changes were made in this task.

## v1.2 operational release gates

- The hosted runtime requires an exact HTTPS identity-provider origin, refuses owner/admin connection credentials and checks that the real PostgreSQL session negotiated TLS. Use a separate one-off owner migration job; never configure ADMIN_DATABASE_URL on the app.
- HSTS is emitted by the compiled app regardless of build-time COOKIE_SECURE; HTTP clients ignore HSTS. Continue to configure secure, HTTPS-only ingress and COOKIE_SECURE=true at runtime.
- Run npm run test:provider after npm run build for the synthetic full-HTTP authentication, recovery and session-revocation contract. This intentionally does not contact Supabase or claim SMTP confirmation.
- The PostgreSQL test now stops the synthetic cluster, copies its data files to a separate directory, starts the restore on a different port and checks data, actor access and audit history plus RLS default denial. This is an isolated cold physical recovery test, not a substitute for hosted encrypted backups and PITR.
- The SQLite system test now backs up a running database and switches the stopped application to an independent restore file. Confirm the specific project, session and authorization after restore.
- Run npm audit --omit=dev --audit-level=high before release. An advisory snapshot is not a penetration test.
- Hosted restore: restore an encrypted, recent backup to an isolated staging DB with no production credentials or traffic, migrate from the owner job, compare record counts and sampled agreement hashes, verify project authorization using two test accounts, then record recovery time and recovery point. Rotate restored session tokens before allowing real users. Do not overwrite the active production DB.
- Rollback: retain the previous immutable artifact and its lockfile. Keep schema migration backward-compatible; rollback traffic first to the previously tested revision. If data restoration is necessary, freeze writes, secure the incident evidence, restore into a separate DB and validate before routing. Record operator, timestamps, failed checks and recovery evidence. Never infer success from a healthy HTTP endpoint alone.
