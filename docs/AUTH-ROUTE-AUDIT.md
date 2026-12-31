# BriefReady authentication and route audit

31 December 2026

## What the screenshot showed

The same message previously covered several provider failures. The alert could also stay on the landing page after the dialog closed. The original provider error was not recorded, so its exact cause cannot be recovered. At the start of this audit the linked Supabase project had no active confirmed or pending users. Local demo accounts do not automatically become Supabase users.

Registration now distinguishes password policy, email restrictions, disabled registration and throttling. Sign-in distinguishes unconfirmed email from incorrect credentials without revealing whether an arbitrary address exists. Switching modes or closing the dialog clears the password and stale error. Confirmation, expired links and recovery are handled inside the dialog and callback fragments are removed from the address bar.

## Live checks

| Surface | Result |
| --- | --- |
| /, /product, /use-cases, /pilot, /about, /contact, /help, /privacy, /terms | All nine returned HTTP 200 |
| Unknown page | HTTP 404 |
| GET /api/health/live and /api/health/ready | Both returned HTTP 200 |
| GET /api/action | HTTP 405 as expected |
| POST /api/action | Capabilities and session lookup returned 200. Anonymous list returned 401. Unknown action returned 400. |
| Supabase confirmation | An unconfirmed synthetic identity was denied, then confirmed with a generated link. Incorrect credentials failed and correct credentials established a session. |
| Password recovery | Invalid token rejected. A generated recovery link allowed the password update. Previous session and old password were rejected. |
| Account | Signed in twice with the new password, exported the account, logged out one session and revoked all remaining sessions. Removed the disposable Auth identity. |
| Gemini | Synthetic cafe brief returned valid JSON and two additional source quotes. |

## Automated coverage

The production build and automated tests exercise the following features using isolated databases and synthetic identities. The provider contract test uses a local mock for registration and recovery email requests. Chromium tests cover the nine public pages at 320, 390, 768, 1024 and 1440 pixels, plus a 943-pixel regression test for the reported dialog issue.

| Area | Actions checked across the suites and live checks |
| --- | --- |
| Authentication and account | capabilities, signup, login, me, logout, forgotPassword, resetPassword, accountExport, revokeAllSessions |
| Intake and workspace | analyze, list, create, get, export |
| Collaboration | invite, revokeInvite, join, clarify |
| Agreements and changes | propose, approve, impact, change |
| Delivery and closing | addMilestone, milestone, notice, ack, terminate, close |

Repeat the isolated suite with RUN_BROWSER=1 and npm run test:all from a shell with Playwright installed and no inherited live DATABASE_URL. Use npm run check:supabase for hosted readiness and npm run check:gemini for a synthetic live model check.

## Still open

- Test delivery of a new signup and password recovery email with a controlled inbox. Generated links verified the token flows only. Check the allowed redirect URL for each environment. [Supabase email delivery guidance](https://supabase.com/docs/guides/auth/auth-smtp) covers restrictions on sending to users outside the project team.
- Set SUPPORT_EMAIL to a monitored mailbox. The contact page currently shows its fallback.
- Verify the final HTTPS domain, secure cookies, and email redirects after an approved deployment. No deployment was performed.
