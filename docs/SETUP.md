# BriefReady local setup and migration

Use Node.js 24 or newer with npm. The project has a Next.js App Router frontend and a server-side action API. This revision adds no runtime packages, tables or migrations. The browser and workbook tests use Python 3.12 or later.

## Local application

In the directory containing package.json, stop the existing development server with Ctrl+C before a clean installation. Windows can lock the native SWC binary while a server is running. An existing, verified installation only needs the second command.

```powershell
npm.cmd ci
npm.cmd run full-dev
```

The Next.js development server runs the frontend and API routes in one process tree. Press Ctrl+C to stop both. To use another port, run `npm run full-dev -- --port 3100` and match APP_ORIGIN if configured.

Open [BriefReady](http://localhost:3000). Create a local account, choose **Start a brief review**, paste an authorized request and supply a project name. A provider can generate a one-use link. Open it with a different account in a separate browser profile. Refresh the project to see the other participant's decisions. The dashboard refreshes when reopened or when you select Refresh. This is a two-person workflow. An agency lead can own multiple projects.

Local mode uses the existing SQLite file under data. No hosted credentials are needed. Preserve that directory through upgrades. If you use configuration overrides, verify APP_ORIGIN matches your exact scheme, host and port. Local registration does not send email.

## Upgrade

1. Stop the old server and make a verified backup of the existing database outside the repository. See [deployment and restore](DEPLOYMENT.md).
2. Install the locked packages and run the build. The normal local database opens with its existing schema. The added project index reads existing records, linked participant names and sessions. No approval or other historical record is rewritten.
3. For an existing PostgreSQL installation already at the current schema, no SQL step is needed for this revision. A new database needs the restricted role, schema and policies in the deployment guide. Use `npm run db:migrate` only against a reviewed target with the migration credentials. Never expose admin credentials to the app runtime.
4. Stop the development server before running `npm run build` followed by `npm start`. The standalone packaging script includes the public screenshot assets and database schema. Check both health routes. Roll back to the previous application build if needed. This revision has no reverse schema migration.

## Reproduce verification on Windows

Run the following from the project root. The test suite starts temporary local servers and databases. Leave DATABASE_URL, ADMIN_DATABASE_URL, production secrets and live AI keys unset. The provider tests use test doubles. Ports 3317–3319 and 55439–55440 must be available.

```powershell
python -m venv .venv
$env:Path = "$PWD\.venv\Scripts;$env:Path"
$env:PYTHONUTF8 = "1"
python -m pip install -r test/requirements.txt
python -m playwright install chromium
npm.cmd install --prefix test-results/qa --ignore-scripts --no-audit --no-fund axe-core@4.14.1
$env:AXE_PATH = (Resolve-Path test-results/qa/node_modules/axe-core/axe.min.js).Path
$env:AXE_STRICT = "1"
$env:RUN_BROWSER = "1"
$env:NEXT_TELEMETRY_DISABLED = "1"
npm.cmd run test:all
```

For an isolated screenshot run, set PREVIEW_DIR to an existing empty local folder. Use PRODUCT_SHOTS only with the synthetic browser test against the disposable loopback database. Inspect every file before copying any newly generated screenshot to public/previews. Never publish user project screens. Build again after replacing public assets. The offline intake check and its limits are documented in [INTAKE.md](INTAKE.md).

## Outstanding launch work

Confirm operator identity, verified support mailbox, enrollment and pricing decisions, privacy and retention policies, hosting region, terms and jurisdiction. Provision the production database with verified TLS, row-level security, tested backups and recovery. Configure HTTPS, secure cookies, the exact public origin, verified signup and recovery URLs. Review real-provider data handling and obtain consent before enabling optional analysis. Complete live email and provider checks, monitoring, dependency audit, manual accessibility review and user acceptance. No hosted environment was changed.
