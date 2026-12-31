# BriefReady Phase 1 engineering plan

Status: independent, disclosed prototype started 27 December 2026; not eligible as work newly produced during CodeOfDuty Round 2. The actual project timeline and AI assistance must not be misrepresented.

## Scope and constraints
Required: one text input; original source preserved; explicit facts (deliverables, features, dates, constraints, responsibilities), Confirmed / Unclear / Missing; exact source spans; vague terms and missing decisions; editable brief + checklist + prioritized copyable questions. The anonymous reviewer is independent of the shared project module.
Optional Phase 1: private two-party projects, client clarification, versioned agreement and mutual approval, milestones, change requests with actual user estimates and dependency impact, notice / handover history.
Outside scope: marketplace, payment processing, CRM, invoicing, certified signatures, autonomous messages, training models, real legal enforcement.

## Architecture
Next.js App Router: client pages and a server-only JSON API; Zod contracts; pure domain rules; persistent SQLite prototype (single process) with authenticated sessions. Production migration to Supabase PostgreSQL/Auth/RLS is a separate deployment step, not claimed complete. Optional server-side Gemini structured extraction; deterministic conservative fallback with clear mode indicator, no external calls without explicitly opting in. No credentials stored in repository.

## Implementation pipeline (in this order)
| Gate | Module | Inputs → outputs | Test and failure behavior |
| --- | --- | --- | --- |
| G0 | Setup | Package lock, app entry and README | Install reproducibly; no app secrets; disclose dates and assistance. |
| G1 | Domain contracts | Source string → requirement records: ID, category, status, modality, exact quote, start/end; missing decisions and questions | Reject invalid/out-of-range evidence, duplicated spans; preserve source. |
| G2 | Extraction/rules | Deterministic pattern extraction → safe structured review; optional Gemini suggestions | Test explicit prices/dates/features, no-login exclusions, optionally/conditional wording, conflicts, empty input, malformed model JSON. Uncertain candidates remain unconfirmed; never invent deadlines or facts. |
| G3 | Anonymous reviewer | Text → view source, three status filters, edit/copy brief/checklist/questions | Browser test typing/analyzing, highlight source, editing and copying; error retains input. Human edits marked proposed unless backed by supplied evidence. |
| G4 | Auth/persistence | Sign up/sign in, session cookie, create private project and invitation | Password hashing, expiring/revocable invite, membership authorization; no project access for unrelated account. SQLite transaction serializes mutations. |
| G5 | Shared clarification | Questions → client answers → new source and updated review; track timeline | Client answer is preserved verbatim; unresolved items remain visible. No unilateral approved state changes. |
| G6 | Agreement versions | Draft scope and terms → immutable hash + distinct actor approvals → active snapshot | Tampered version, duplicate approval, stale edits, and cross-project access tests; each edit creates new pending ID; both roles approve same version. |
| G7 | Change impact | New request + current approved version + user estimate/rate and proposed date → candidate classification, related requirement IDs, explicit cost | Detect likely included defect vs additional scope vs unclear; human overrides. No cost changes until two approvals on new version. Currency integer minor units. |
| G8 | Delivery + closeout | Approved deliverables → milestones, submission and client acceptance; notice/acknowledgment → history | Reject unapproved milestones; client cannot accept on freelancer's behalf; immutable audit entries; closeout records outstanding items, never claims legal enforcement. |
| G9 | End-to-end | Two isolated browser sessions and a full website scenario | Sign-up, invite, clarify, approve, change, decline, approve, milestone sign-off, notice; verify persistence, invalid access and repeat approvals. Run unit tests and production build. |
| G10 | Handoff | Source ZIP, setup/readme, test evidence | Exclude node_modules, DB, sessions, credentials; provide actual pass/fail and remaining limitations. |

## Golden scenario
Client: “Build a modern website quickly with a contact form. Budget: ₹30,000. No admin dashboard.”
Confirmed: website, contact form, budget, exclusion. Unclear: modern, quickly. Missing: pages, form destination, content owner, acceptance criteria. Client clarifies Home and Contact, form destination, no admin, fixed date. Freelancer proposes ₹30,000. Both approve exact V1. Client asks admin dashboard → candidate extra scope, 8 hours at ₹1,000/hour → proposed ₹8,000, revised ₹38,000, deadline entered by freelancer. Rejection keeps V1; mutual approval activates V2. A broken agreed contact form is a potential defect, not automatic new work.

## Testing discipline
Every gate is checked with unit/integration tests before the next. Production build plus browser smoke test; do not claim a Gemini live test without a configured key, Supabase production deployment without actual access, real user research or legal compliance. Record exact test failures in handoff.
