# BriefReady v1.2 — release hardening
30 December 2026 | Independent product work, not hackathon submission evidence.

## Decision
Local release candidate with stronger security and operational recovery gates. Public paid launch remains NO-GO until real hosted services, security review, operating policies and customer evidence are in place. No public deployment, live provider account, real customer data, purchase or submission was authorized or attempted.

## Actual changes from v1.1
- Fail closed on unknown deployment mode, non-HTTPS/path/credential-bearing Supabase provider origin, and admin database connection credentials in deployed runtime.
- Require negotiated PostgreSQL TLS on the actual session, in addition to existing certificate verification and restricted-role checks. Hosted TLS itself still needs verification.
- Emit HSTS from the compiled app independent of build-time cookie settings; retain existing browser security headers and HTTPS cookie requirement.
- Added full HTTP identity-provider contract suite using a strictly local synthetic provider; signup verification, login, recovery, failed token, reset, all old sessions revoked, re-login, original project preservation and HSTS.
- Automated SQLite online backup, integrity check, restart using independent restore file, original account/project access and anonymous denial.
- Added provider contract to release gate and high-severity production npm vulnerability check to CI. CI itself has not been executed remotely.
- Documented isolated hosted restore, rollback and operator validation; no owner secrets are included.

## Local test evidence
- 146/146 unit and contract tests passed (including strengthened production configuration assertions).
- Lockfile installation and Next.js standalone production build passed.
- Synthetic provider HTTP workflow passed. No real Supabase/SMTP or Gemini interaction.
- SQLite and real embedded PostgreSQL 17: full integration and restart, 31 security assertions and 50 commercial response assertions per engine, 97-request load smokes per engine.
- PostgreSQL restricted app role, row-level access isolation, cross-actor reads/writes denied, immutable audit/source and browser DB role denial passed.
- SQLite online backup restored and verified in an independent file.
- npm audit --omit=dev: 0 reported advisories in the returned advisory snapshot, not an independent penetration test.
- Actual Chromium full two-account workflow, motion and four-palette responsive checks passed independently on both SQLite and PostgreSQL (including 320/390/768px and no page errors).
- PostgreSQL cold physical backup restored to a separate cluster directory and port: project count, authorized access, audit history and default RLS denial verified. This is not hosted online recovery/PITR.

## What still needs authorization and real evidence
1. Set up separate staging Supabase, SMTP and restricted role; real two-user confirmation, recovery, provider session expiry and HTTPS/TLS checks.
2. Run the opted-in real Gemini workflow with cost caps and independent consented requests; verify provider failure and output quality.
3. Run hosted DB backup/restore, rollback, ingress/rate limits, error alarms, support, privacy/retention and incident procedures. PostgreSQL client pg_dump/pg_restore were absent here; local cold snapshot restore passed, but no hosted recovery claim. Docker was also unavailable here.
4. Independent security review; five customer interviews and three supervised trials; pricing/payment and refund/support validation. Do not charge before informed pilot gates pass.
5. Automated billing, tax/invoicing integrations, multi-seat teams and certified signatures remain outside agreed initial scope.
