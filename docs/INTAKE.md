# Content intake and provenance

The local workbook was inspected on 31 December 2026 using its ten sheets. Row 4 describes how to complete each column. Actual records begin on row 5. The only supplied brand value was the public product name BriefReady. All eight record sheets had zero populated data rows. No project, alias, historical decision, customer asset or authenticated approval was imported. No changes were made to the original workbook or existing accounts.

## Offline review

Run `python -B scripts/intake.py` from the project root with the workbook alongside package.json. An alternate workbook path is accepted. Run `python -B test/intake.py` for the mapping tests. This uses the Python standard library, reads only the local template and prints counts. It does not upload, write project rows, send email, contact a model or authenticate anyone. XLSX files are ignored by Git and Docker. Keep backups and source evidence in approved private storage outside the application. Use a reviewed values-only workbook with ISO date text. Numeric Excel dates require conversion by the content owner. Formulas stop the review.

Use the exact template column order. One unique project key must match one request. The candidate function requires a title, the original text, a source reference, explicit redaction confirmation of Yes and permission of Private use. Missing fields, duplicates and other permission phrases require manual review. A positive count is a structural check. A human must still confirm ownership, all visibility restrictions, evidence, the intended account and permission to share with the invited client. No automatic import is enabled.

| Sheet | Mapping and boundaries |
|---|---|
| Start Here | Input instructions only. |
| Brand and Website | Product name is public. Keep blank claims hidden. The deployment operator supplies a verified support address through SUPPORT_EMAIL. |
| Projects | Key links to request, title maps to create.title. Client and freelancer aliases do not create accounts. Start date, status, last-update evidence and visibility stay in the source register. An explicit amount maps to integer minor units with the supplied currency. Blank remains unknown. |
| Original Requests | Preserve exact redacted wording for analyze.source with useAI false. Keep request date, channel, source reference, redaction and permission in the private register. Creating a new workspace requires a signed-in owner, a review and explicit save. |
| Clarifications | Keep quote, actor, answer, date and evidence reference together. A participant can independently record a fresh answer for a matching requirement. Never impersonate a historical author. |
| Agreement Terms | Record original version, terms, deadline and decision as historical evidence only. A new proposal needs explicit price, currency and scope. Both members decide on that new version and hash. |
| Milestones | Preserve historical version, criteria, dates, evidence and feedback outside live state. A current milestone requires an active agreement and provider action. |
| Scope Changes | Preserve request, human estimate, source, decision and actual dates. Historic decisions do not activate a new scope. |
| Notices and Handover | Keep actor, note, evidence, effective date and visibility as historical material. Never synthesize acknowledgment or closure. |
| Assets and Proof | Require permission for the exact public placement and supporting evidence. No customer logos, claims or records are used. |

The application timestamps new authenticated events using the server clock. It has no historical event import endpoint. If historical records must be viewable inside the app, design a separate read-only evidence store with provenance, permission review and access controls before importing. Do not backdate live events.

## Missing inputs

The workbook has no approved promise, target audience text, use-case copy, visual preferences, operator identity, support contact, domain, price, availability, retention policy, jurisdiction, customer proof or approved terms/help copy. Current feature and help text describes working functions. The pilot, privacy and terms pages state limits and avoid promises about enrollment, jurisdiction or commercial service.

For a real project supply a stable alias, participant authorization, permitted redacted request and reference, dates where known, agreement evidence, client answers, deliverables, milestones and decision history. No private projects are required to run the local application.
