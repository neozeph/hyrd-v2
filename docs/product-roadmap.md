# HYRD product and agentic development roadmap

Research date: 2026-12-05, Asia/Manila.
Status: direction accepted in principle, subject to per-feature feasibility,
security, and acceptance checks. This is not an assertion that the features exist.
This roadmap preserves the existing architecture and supplements
[feature-workflow.md](feature-workflow.md). Implementation evidence is recorded
separately below so proposed features are not confused with working functionality.

## Product decision

Build a free job-search workspace for early-career applicants: track an opportunity,
understand the resume changes it needs, take the next action, and prepare for interviews.
Portfolio value should come from complete, reliable user journeys and explainable
engineering decisions. SaaS polish does not require payments, team workspaces, or an AI chatbot.

Recommended positioning: **Know what to apply for, what to improve, and what to do next.**
This is a product hypothesis, not evidence of market demand. Validate it with a few
real job seekers before expanding beyond the first complete journey.

Working budget assumption: free to use, no mandatory paid product APIs, and a $0
hosting target for a portfolio demo or small beta. Unlimited public usage and production
availability cannot be promised on free tiers. Development-agent access and developer
time are separate from the application's hosting/API budget.

## Current code baseline

Inspected local checkout: `0d637bb` on `dev`. Prior release verification records
the merge into `main`; this research did not change the checkout or rerun deployment tests.

- Implemented: registration/login/logout, cookie sessions, CSRF, ownership-scoped
  application CRUD, search/filter/sort/pagination, dashboard totals, pipeline/table
  views, and a create/edit/detail drawer.
- Present in the data model: company, position, status, location, job URL, notes,
  applied date, owner, and creation/update timestamps.
- Missing from the model: job-description snapshots, follow-up tasks, interview
  events, contacts, status-transition history, and resume versions.
- Settings are read-only. Auth routes do not expose profile editing, password
  recovery, or account deletion. Public legal pages remain drafts.
- Baseline CI checks API and web on `main` pull requests and pushes. The local M0
  follow-up now adds an audit gate and browser suite, pending manual commit/hosted CI.
- Current dashboard counts describe present statuses, not historical conversion rates.

## Competitor inspiration

Official product and pricing pages were checked. These are vendor descriptions,
not hands-on product tests or independent proof of outcomes. Free allowances can change.

| Product | Verified inspiration and free boundary | HYRD takeaway |
| --- | --- | --- |
| [Teal pricing](https://www.tealhq.com/pricing) and [tracker guide](https://help.tealhq.com/en/articles/14435727-how-to-track-your-job-applications) | Free unlimited job tracking and resumes, basic analysis, limited keyword matching. Tracker guidance links follow-up dates, contacts, notes, and the resume used. | Put the next action and preparation context beside the job. Avoid cloning the entire resume builder. |
| [Huntr pricing](https://huntr.co/pricing) | Free tracking up to 100 jobs, unlimited base resumes, basic matching/scoring, contact management. Advanced matching and AI features are paid. | Make applications a small personal CRM with dated activities. Keep useful diagnostics understandable. |
| [Simplify tracker](https://simplify.jobs/job-application-tracker), [FAQ](https://simplify.jobs/faq), and [Plus guide](https://help.simplify.jobs/articles/5623502-whats-included-in-simplify-features-and-pricing) | Tracker and Copilot autofill are free. Job-specific AI tailoring is premium, and Autopilot uses credits. The tracker includes notes, contacts, and CSV import. | Reduce repeated entry through import and reuse before building a browser extension. |
| [Jobscan plan](https://app.jobscan.co/plan) | The free plan advertises five resume scans monthly, a tracker, resume builder, and resume manager. Unlimited scans and AI optimizations are paid. | Job-description comparison is useful, but HYRD should explain its checks instead of implying access to employer screening systems. |

Source caution: Simplify's own [tailoring guide](https://simplifyjobs.featurebase.app/help/articles/0515607-tailor-your-resume-with-copilot)
says its resume/keyword scores are not the employer's ATS score. HYRD should make
the same distinction. ATS means applicant tracking system, software used by employers
to manage applications. There is no single universal employer score HYRD can reproduce.

## Approaches considered

| Approach | Benefit | Cost or limitation | Recommendation |
| --- | --- | --- | --- |
| Improve tracking only | Smallest scope, strong daily usefulness | Limited preparation support | Use as the first feature slice |
| Tracker plus browser-based resume diagnostics | Connects organization and preparation, no model API bill | Rules have false positives and cannot judge overall candidate quality | Recommended product direction |
| Full AI job-search platform | Generated writing, automation, semantic comparison | Model cost/quotas, privacy, hallucinations, integrations, abuse and maintenance | Defer |

Keep Express, Prisma, PostgreSQL, React, Vite, and TanStack Query. No framework,
authentication-provider, or infrastructure migration is justified by this roadmap.

## Free operation strategy

| Capability | Initial implementation | Boundary |
| --- | --- | --- |
| Follow-up reminders | Due/overdue list computed when the app loads | No promise of background alerts while the app is closed |
| Calendar support | User downloads an `.ics` event | No Google Calendar OAuth or synchronization |
| Resume checks | Pasted resume text processed in browser memory | No raw resume upload, logging, analytics capture, or persistence by default |
| Job-description comparison | User pastes text and confirms relevant terms | No scraping or proprietary job-board API |
| Message preparation | Editable follow-up and thank-you templates, copied by the user | No automated email delivery or employer submissions |
| Data portability | Authenticated CSV/JSON export, later validated import | No cloud file-storage dependency for the first release |
| Demo | Isolated fictional in-browser sample data | No shared writable demo account or real applicant records |

The browser [File API](https://developer.mozilla.org/en-US/docs/Web/API/File_API/Using_files_from_web_applications)
can read files selected by a user. If demand justifies file import later, evaluate
PDF parsing in the browser separately. Scanned PDFs require OCR and complex layouts
can scramble text. Do not label a pasted-text checker as a PDF layout or ATS parser audit.

Hosting checks as of the research date:

- [Vercel Hobby](https://vercel.com/docs/plans/hobby) has included usage limits.
  Keep the static frontend and current API proxy. Recheck terms and limits before launch.
- [Render Free](https://render.com/docs/free) sleeps after 15 minutes without traffic
  and can take about a minute to wake. Its documentation positions free instances
  for hobby/testing rather than production. Handle slow startup and retry in the UI.
  Do not add artificial keep-alive traffic to conceal the limitation.
- [Neon Free](https://neon.com/pricing) currently lists 100 CU-hours and 1 GB PostgreSQL
  storage per project, with resource limits. Prefer bounded text records and avoid
  resume-file archives until storage/retention are designed. Do not select a new AI
  gateway merely because the provider also has a free database plan.

Set explicit input, record, import, and response-size limits in each feature design.
Measure actual usage rather than promising an unmeasured user capacity. Prefer
pausing growth or reducing scope to silently enabling paid usage.

## Ordered milestones

Each milestone is a group of small tasks, not one large agent prompt. Size estimates
are relative scope, not calendar commitments. Reassess after each completed slice.

### Feasibility and security review: 2026-12-05

These are code-grounded engineering judgments, not completed feature tests.
No change requires replacing the current stack.

| Feature | Stack-compatible approach | Decision and prerequisite |
| --- | --- | --- |
| Next action and follow-up | Nullable Prisma fields, Zod validation, existing drawer and query invalidation | Build first after M0A. Define date/timezone semantics before migration. No background notification promise. |
| Job-description snapshot | Bounded plain text associated with owned application | Build. Never render pasted HTML or fetch the submitted job URL on the server. |
| Status history | New related records written transactionally with status updates | Build after basic follow-ups. Define concurrent-edit policy and how old records are represented. Do not invent past transitions. |
| Resume text checks | Pure TypeScript functions in the React application | Build a narrow version. Exact duplicates, known placeholders, and user-confirmed terms are credible. Section detection is advisory. No ATS or candidate-quality score. |
| Resume files and OCR | Additional parsers, untrusted content handling, resource limits | Defer. Pasted text meets the initial need with less cost and attack surface. |
| Interview events and contacts | Owned Prisma relations, bounded fields, existing application detail view | Build later. Check ownership of the parent on every nested operation and define retention/deletion. |
| Account deletion | Existing password verifier and database cascade relations | Feasible but security-sensitive. Reauthenticate, CSRF-protect, rate-limit, invalidate all sessions, and confirm in UI. Never accept the deletion target from arbitrary client user IDs. |
| Data export/import | Authenticated field-selected JSON export first; CSV as a later separate task | Build incrementally. Do not export password/session fields. Bound import size, preview changes, and prevent repeated submissions. |
| Historical analytics | SQL over actual recorded transitions and application dates | Conditional on M1 history. Existing current-status totals are insufficient for historical funnels. |
| Recovery email | New recovery-token flow and independently verified email delivery | Conditional before public signup. No security-question shortcut, shared reset secret, or reset token returned in API responses. |
| AI generation, inbox sync, auto-apply | External models, OAuth, or employer integrations | Defer under the guaranteed-$0 runtime goal. Not needed for the first portfolio release. |

Code inspection found a prerequisite worth fixing before adding more fields:
`createApplicationSchema` accepts company/position strings longer than the
`VARCHAR(200)` database columns. A read-only runtime probe confirmed that both
201-character values pass validation. The schema also accepts `ftp://` job URLs.
This is an input-contract/policy gap, not a demonstrated code-execution exploit.

M0A must align application field bounds with storage and define an `http`/`https`
job-link allowlist. Check create and update paths plus existing records when
designing the fix. The 100 KB JSON request cap does not replace field validation.
Expected acceptance: invalid inputs receive a controlled client error, boundary
values still work, and existing valid links remain usable.

Security references:

- [OWASP password recovery](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html):
  recovery needs non-enumerating responses, limited attempts, and expiring single-use
  reset tokens. Delivery and session policy are part of the design, not just a form.
- [OWASP CSV injection](https://community.owasp.org/attacks/CSV_Injection):
  quoting alone is not a universal spreadsheet-formula defense. Start with lossless
  JSON export. Define CSV's target consumer and test adversarial formula/quote/delimiter
  cases before adding it. Do not claim universal spreadsheet safety.
- [OWASP file uploads](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html):
  uploaded files require type/content checks, storage decisions, permissions, and
  resource limits. Deferring resume uploads avoids adding that surface prematurely.

Every task must name its failure cases: another user's IDs, oversized/malformed
input, stale session, repeated submission, failed request, and relevant concurrency
or date boundaries. Test only applicable cases, with no invented coverage claims.

### M0. Trustworthy portfolio foundation

Split this milestone so privacy/account work does not turn one task into a large rewrite.

**M0A: release and input-safety gate, before the first new product feature.**

0. Align application input bounds with database limits and restrict job links to
   supported web schemes. Write failing schema/API tests before changing validation.

1. Finish post-deployment browser verification on identified web/API revisions,
   including session expiry and API-failure/retry states. Earlier smoke results
   must remain associated with the deployment actually tested.
2. Provide one documented verification entry point, add a compatible dependency-audit
   CI gate, and automate one registration/application/edit/logout browser journey.
   Choose the browser harness when implementing, not by adding dependencies now.
**M0B: account/data controls, before inviting public users to store important data.**

3. Add authenticated, field-selected JSON export first and reauthenticated account deletion in separate tasks. Test
   ownership, CSRF, password confirmation, cascade behavior, and session invalidation.
   JSON application export is now implemented and verified locally (1,000 records/
   5 MiB cap). The user reports its PR and deployment complete. Reauthenticated
   account deletion is now implemented locally with password/typed confirmation,
   CSRF/Origin checks, rate limiting, cascade deletion, and all-session revocation.
   Account deletion is committed as `3a41d5b`. The user reports its PR and deployment
   complete. Its CI result and deployed browser behavior have not been independently verified.
4. Resolve privacy/retention wording and decide account recovery before public signup.
   Recovery email is not assumed free or available: verify delivery, domain, quota,
   and abuse controls first. Until then, use a limited/disposable-account beta.
   Public draft pages now describe export, deletion scope, backup uncertainty, and
   the absence of password recovery. The owner chose to defer password recovery
   while retaining it as a requirement before a wider public release. Registration
   now discloses the risk of losing account access during the limited beta.
   Privacy contact and configured backup retention remain pending. This does not
   finalize the privacy policy or terms. The beta notice does not restrict who can
   register or implement an invitation system.

M0A exit evidence: input boundary tests pass, a fresh checkout can run documented
checks, and a repeatable browser journey passes. A limited/disposable-account beta
can then evaluate M1 while M0B is developed in separate slices.

Full M0 exit evidence: a fresh checkout can run documented checks, CI records results,
the deployed core journey passes, users can export/remove their data, and recovery
and privacy limitations are explicit. Existing user records must survive migrations.

### M1. A daily action workspace

Relative scope: medium. First product milestone after M0A.

Deliver in order:

- M1.1: One optional next-action description and follow-up date per application.
  Show due today and overdue items, with reschedule and clear actions.
  Implemented locally: bounded next action, PostgreSQL DATE, owner-scoped paginated
  due queue, rescheduling/clearing, and additive JSON export fields. The device's
  date defines today. No automatic email reminders. Local verification evidence
  is tracked in verification-checkpoints.md. Hosted migration and deployment remain pending.
- M1.2: Save a manually pasted job-description snapshot and optional application
  deadline. Display the captured date and source URL. Do not fetch arbitrary URLs.
  Implemented locally: bounded plain text, independent source URL, server-only capture
  timestamp, date-only deadline, replace/clear, and export support. Long descriptions
  are omitted from lists. Source references are user supplied, not verified. Migration,
  commit, and hosted acceptance/deployment are tracked separately in checkpoints.
- M1.3: Record status transitions with timestamps in the same database transaction
  as the status change. Keep ordinary notes separate from generated history.

Acceptance: create a follow-up, see it become due using a controlled test clock,
reschedule it, refresh, and verify persistence. Define whether each field is a
date-only value or an instant. Test midnight boundaries and ownership. Concurrent
status edits must not create history inconsistent with the saved status.

Portfolio evidence: schema migration, transactional integrity, time handling,
cache invalidation, and a clear daily user task.

### M2. Explainable resume checker without paid AI

Relative scope: medium. This is the first distinctive preparation feature.

- M2.1: Pasted-text resume review. Start with leftover placeholders, exact repeated
  bullets, and text-length observations. Add possible missing sections only as advisory checks. Every finding
  identifies the triggering text and explains its rule. Treat suggestions as
  review prompts, not universal resume requirements.
- M2.2: Compare pasted job-description text with the resume. The user confirms
  relevant skills/phrases before comparison. Show matched and missing terms with
  text evidence. Handle case, punctuation, aliases, and negation deliberately.
- M2.3: Link the checker to a tracked application and its saved job description.
  Copy/download the findings. Do not automatically save the resume content.

Do not call the result an employer ATS score, hiring prediction, or semantic fit
judgment. Start with findings and term lists instead of a composite score. Missing
words are not proof of missing experience. Never encourage invented achievements.

Acceptance: fixed examples produce repeatable findings, unrelated text does not
match accidentally, empty/long/Unicode input works, and the resume analysis sends
no resume text to the server or a third party. Verify the network boundary in tests.
Pasted-text checks cannot certify PDF layout, spelling in every language, truthfulness,
or how an employer will rank an application. Start with English rules and label that scope.

Portfolio evidence: transparent algorithms, privacy by design, testable text
processing, and documented accuracy limits.

Additional security gate: analysis stays in browser memory. Do not put resume
text in URL parameters, browser persistence, telemetry, crash reports, or API
requests. Treat resume/job text as text when rendering. Use bounded input and
literal/escaped term matching rather than executing user-provided regular expressions.
Report benchmark conditions before claiming responsive analysis on large inputs.

### M3. Interview preparation attached to the application

Relative scope: medium. Build after users can track actions and review their resume.

- Interview events with round, date/time, timezone, type, and preparation notes.
- Recruiter/interviewer contact details entered manually, scoped to the user's job.
- A small reusable STAR story bank: Situation, Task, Action, Result.
- Question checklist and editable follow-up/thank-you templates. Copy only, no sending.
- Optional `.ics` export after scheduling behavior is stable.

Acceptance: an applicant opens the job and sees the next interview, relevant
questions, and notes together. Test timezone changes, deleted applications,
ownership, and calendar escaping. Store sensitive contact data only when needed.

### M4. Portability and actionable insights

Relative scope: medium. Depends on history from M1, not just current status counts.

- CSV export/import with mapping, preview, validation errors, and explicit confirmation.
  Prevent duplicate import on accidental repeat submission. JSON export is delivered in M0B.
- Optional resume-version labels associated with an application, such as
  `Backend CV v2`. Start with metadata, not hosted PDF/DOCX storage.
- Weekly review: overdue follow-ups, stale active applications, and stage activity.
  Historical conversion metrics require documented cohorts and denominators.
  Show sample size and avoid implying a resume caused an interview outcome.

Acceptance: importing a small fictional spreadsheet gives an accurate preview and
deterministic results. CSV output is tested against formula injection in the chosen
spreadsheet consumer, with its portability limits documented. Two users'
data never mix. A worked history fixture independently verifies each reported metric.

### M5. Portfolio presentation and user validation

Relative scope: small to medium. Focused polish can accompany earlier milestones.

- A no-login demo using fictional local data, isolated from real accounts and API writes.
- Purposeful onboarding: add first job, set next action, optionally review a resume.
- Preserve the existing visual direction and improve hierarchy, mobile usability,
  keyboard access, and loading/empty/error states within each feature.
- A short project case study: problem, architecture, constraints, trade-offs,
  regression tests, deployment evidence, and what changed after user feedback.
- Test the end-to-end journey with a small set of early-career job seekers.
  Record friction and prioritize observed problems rather than adding features by count.

Portfolio release criterion: a reviewer can try one complete journey quickly,
inspect the tests and architecture, and understand the cost/privacy decisions.

## Optional backlog and explicit deferrals

Consider after feedback: tags, priority, duplicate-job warnings, salary ranges
with currency, accepted/hired outcome, and a printable weekly review.

Defer: AI rewriting/chat, automatic applications, email inbox sync, browser
extensions, job-board scraping, native mobile apps, OCR, hosted document archives,
team roles, payments, microservices, vector databases, and custom model training.
These are not prerequisites for a credible portfolio application.

## Agentic delivery workflow

Agentic here means an agent assists development within bounded tasks. It does not
require deploying an AI agent inside HYRD or purchasing a model API for users.
Use one implementation agent by default. Add a separate reviewer only when an
applicable workflow calls for it or the user requests it. Do not create a team
of agents or autonomous deployment system for routine work.

| Stage | Agent deliverable | Human decision/evidence |
| --- | --- | --- |
| Assess | Relevant code, Git state, baseline, and actual user problem | Confirm consequential unknowns |
| Specify | Small task brief with non-goals, data/privacy impact, and acceptance examples | Approve product/scope choices |
| Plan | Exact affected areas and verification order | Review significant schema/security/cost decisions |
| Implement | Failing regression check, minimal change, passing relevant checks | Explain the important decision |
| Review | Correctness/security/complexity findings and resolved risks | Review the concrete diff |
| Verify | Tests/builds and relevant browser/API/data outcomes, tied to a revision | Accept evidence and name gaps |
| Release | Suggested commit groups/messages and PR/release checklist | User stages and commits manually; merge/deployment need authorization |
| Learn | Concise lesson entry and one question with its answer | User can compare their understanding |

Use a new branch per task when the user manages Git. Agree the PR base and
deployment branch from actual settings. Current CI targets `main`; do not assume
a PR into `dev` runs those checks. No change to branch policy is made by this roadmap.

Every task brief must include:

```text
Task ID and outcome:
Current behavior and evidence:
Required behavior:
Non-goals:
Expected files/modules:
Schema and migration impact:
Ownership, validation, privacy, and cost constraints:
Acceptance examples and independently derived expected results:
Regression test to observe failing before the fix:
Relevant unit/integration/browser checks:
Release and rollback considerations:
Learning question and answer:
```

Done means the acceptance examples pass, relevant review findings are addressed,
the evidence identifies local/CI/staging and the tested revision, and limitations
are recorded. A local task may be implementation-complete while its deployed
verification is still pending. Never mark both complete from one set of results.

## First agent-ready product task

The first implementation task, **M0A input-boundary hardening**, is complete
locally with the evidence below. It has no new service cost or database migration.
It is not committed or deployed. The repeatable verification/CI/browser-test entry
point is now implemented locally as recorded in [verification checkpoints](verification-checkpoints.md).
Remaining M0A release evidence includes execution of the changed CI workflow and
post-deployment checks against identified frontend/API revisions.

After M0A, start **M1.1: follow-up date and next action**.

- Outcome: the user knows which application needs attention today.
- Areas: Prisma application model/migration, application validation/types/mapper,
  repository/service/controller as needed, web API/types/query hooks, application
  drawer, and dashboard. Reuse existing layers and controls.
- Non-goals: background email, push notifications, recurring tasks, calendar sync,
  AI recommendations, and unrelated dashboard redesign.
- Acceptance: a user can set, edit, clear, and reload a follow-up. The dashboard
  correctly separates today and overdue items. Another user cannot read or alter it.
- Design decision still needed: date-only versus exact-time reminders. Recommend
  a date-only follow-up for this slice and explicit timezone semantics for due lists.
- Tests: invalid input, null/clear behavior, midnight/date boundaries, ownership,
  query refresh after edits, and a real browser save/refresh journey.

## Management checkpoints

Review scope after M1 and M2. If people do not use the next-action view or cannot
understand checker findings, improve those before starting more modules. No delivery
dates are promised before task breakdown and review of the user's available time.

The proposed first portfolio release is M0 + M1 + M2 with a focused demo. M3 and
M4 deepen the product after that release. M5's final case study follows real evidence.

**Learning question:** Does a SaaS-style portfolio require paid AI or billing?
**Answer:** No. Reliable multi-user workflows, ownership checks, data portability,
clear UX, tests, and deployment evidence demonstrate stronger engineering than
adding a subscription screen or an unexplained AI score.

## Implementation evidence: input-boundary hardening, 2026-12-05

- Before the fix, six new schema checks failed. API regression checks reproduced
  an oversized company returning 500 and an FTP job URL returning 201.
- The shared application schemas now enforce the existing 200-character column
  limits for company, position, and location on create/update. Job URLs accept
  only HTTP/HTTPS. Optional location/URL fields can still be cleared.
- The full API suite passed: 104 tests across 12 files. API TypeScript checking,
  production build, and the focused schema/database tests passed.
- A supplementary-Unicode probe accepted 200 code points and rejected 201 with
  the installed Zod version. HTTP/HTTPS case variants remain accepted.
- Independent read-only review found no actionable findings. These results are
  local evidence, not a full penetration test, whole-application security audit,
  or proof that future roadmap features work.
- No new dependency, database migration, Git staging/commit, or deployment.
  Existing stored non-web links are not rewritten. They must be corrected or
  cleared when submitted in a later edit under the new policy.

## Implementation evidence: application JSON export, 2026-12-05

Settings downloads a versioned, owned application snapshot through
`GET /api/applications/export`. The read-only snapshot uses batches of 50 with
record/UTF-8 byte limits, private/no-store headers, and an explicit public-field
mapper. Larger exports fail entirely rather than losing records silently.
The UI cancels on navigation and handles expired sessions, limits, and retry.

Full local verification passed: 111 API tests, 62 web tests, and three browser
scenarios including parsing the actual downloaded JSON. Types, lint, builds, and
audit passed with zero findings. Focused review found no actionable issues.
This does not complete account deletion/recovery, full account backup, CSV/import,
or hosted verification. No dependency, schema migration, commit, or deployment was added.
