# API and contract reference

All application actions use POST /api/action with JSON `{action:"...", ...fields}`; the same-origin browser automatically sends the httpOnly cookie. No direct database API is exposed. Protected project reads and writes require an authenticated member. The server validates every payload with Zod, caps the request at 262,144 UTF-8 bytes, verifies source evidence, and maps known errors to status codes. Production uses APP_ORIGIN for CSRF checks.

## Action matrix

| Action | Input beyond action | Result |
|---|---|---|
| capabilities | none | recovery availability, model capability and support contact |
| analyze | source (1–12,000 chars), optional useAI | records, source, dependencies, warning, mode |
| signup/login | email, password (8–150), optional name | user, opaque cookie or verificationRequired |
| forgotPassword | email, hosted Auth only | generic result |
| resetPassword | recoveryToken, password, hosted Auth only | update + revoke local sessions |
| me/logout | cookie | safe user or session revoke |
| list | cookie | projects visible to this account, sessionCount and authSource |
| create | title, review with source and optional source-backed candidates in records (server reconstructs rule records), optional draftArtifacts | project and revision=0 |
| get/export | projectId | project snapshot (no invite secret); export timestamp |
| invite | projectId, expectedRevision | project + one-time invite token |
| revokeInvite | projectId, expectedRevision | revoke pending invite |
| join | projectId, 48-char token | project, increments revision |
| clarify | projectId, expectedRevision, requirementId, answer | append sourced clarification |
| propose | projectId, expectedRevision, terms, optional resolutionIds (one prior clarification per requirement) | new pending version and hash |
| approve | projectId, expectedRevision, versionId, hash, decision approve/reject | exact-version decision |
| impact | projectId, request, hours, rateMinor, date, classification | calculated impact and revision |
| change | same as impact + expectedRevision and explicit scopeOverride for overlapping exclusions | new proposal, never unilateral approved scope |
| addMilestone | projectId, expectedRevision, title, due, optional criteria | freelancer adds milestone |
| milestone | projectId, expectedRevision, milestoneId, decision submit/accept/correct/proposeCancellation/acceptCancellation/rejectCancellation, optional note (required for structured submit/correct and cancellation proposal) | role-gated state |
| notice | projectId, expectedRevision, reason, date, obligations | recorded notice |
| ack | projectId, expectedRevision, noticeId | acknowledgment by other party |
| terminate | projectId, expectedRevision, noticeId, hash, decision approve/reject | distinct mutual termination decision, only after receipt acknowledgment and date/obligations |
| close | projectId, expectedRevision | client closes only when all milestones accepted or mutually cancelled and one accepted belongs to active version |
| accountExport | cookie | safe account/project index; download full records per project |
| revokeAllSessions | cookie | revoke all BriefReady sessions and clear cookie |

All project IDs are UUIDs. Money uses integer minor units (₹1 = 100), with explicit supported ISO currency. Dates are ISO YYYY-MM-DD or empty. Requirement IDs refer to immutable reviewed source. The UI sends the exact project revision it loaded; on a 409 conflict, refresh and re-review the updated state before trying again. Client cannot choose actor ID or role. The API returns no raw credentials, session hashes or invite hashes. Tokens are transmitted only for explicit invite generation/acceptance.

## Terms

title, scope, priceMinor, currency (INR/USD/EUR/GBP; no automatic conversion), deadline, responsibilities, revisions, paymentMilestones, notice, cancellation, handover, ownership, acceptance. All terms are proposed together and bound to the version hash, not independently edited after approval. Hash detects inconsistent data but is not a certified digital signature.

## Failure codes

400 invalid fields, unsupported action or invalid invite; 401 authentication required/invalid; 403 wrong origin or unauthorized action; 404 unavailable project; 409 stale revision or closed/conflicting state; 413 request too large; 415 wrong media type; 429 rate limited; 500 sanitized unexpected failure, 503 provider unavailable or readiness failure. Error responses include requestId for troubleshooting without exposing raw DB errors.

See test/integration.mjs for the complete ₹30,000 → ₹38,000 scenario, test/security.mjs for real HTTP attack/failure cases, test/providers.test.mjs for mocked provider behavior, and test/postgres.mjs for restricted-role RLS and restart checks.

## Project index

The list action reads the authenticated participant's projects. Each item contains the title, project ID, participant display names where available, server-derived role, joined, active, closed, pending and pendingKind, approved priceMinor, currency and deadline, the latest action and timestamp, noticeReview, readyForHandover and non-cancelled milestone summaries. A missing price is null. Explicit zero is a valid agreed amount. No member email, session identifier, source, approval hash, invitation token or evidence body is added to the project index. Session count includes only unexpired sessions for this account.

All new fields are additive. Account export retains the original compact index. The dashboard role filter only narrows the returned projects. A project action still resolves membership and role on the server. A new proposal requires an explicit currency and amount in the UI. Decisions continue to require membership, revision, pending version ID and hash.
