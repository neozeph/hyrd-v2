# Verified MVP checkpoints

Started: 2026-12-03. Scope: reproducible local setup, automated baseline,
focused stabilization, then staging verification. Preserve the existing
Express/Prisma and React/Vite architecture; add no dependencies or product features.

## 1. Reproducible local setup

- [x] Install the locked dependencies with `npm ci` at the repository root.
- [x] Create missing API `.env`, API `.env.test`, and web `.env.local` from
  their checked-in examples. Confirm these files are ignored by Git.
- [x] Start PostgreSQL with `docker compose up -d`.
- [x] Create `hyrd_test` once, separately from the development database `hyrd`.
- [x] Generate Prisma Client and apply migrations to both local databases.
- [x] Run the documented setup commands and reconcile instructions with results.

Before running database tests, verify that `DATABASE_URL` selects the local
`hyrd_test` database and `NODE_ENV=test`. Tests delete application records;
never run them against development, staging, or production data. Do not print
connection strings containing credentials into reports or commit environment files.

## 2. Automated baseline

Run from the repository root after setup:

```powershell
npm run typecheck
npm run lint --workspace=web
npm test
npm run build
git diff --check
```

- [x] Both workspaces receive TypeScript checks.
- [x] Frontend lint passes.
- [x] Frontend tests pass.
- [x] API tests pass against the dedicated test database.
- [x] Both production builds pass.
- [x] Record command results and separate environment failures from code failures.

Do not treat existing CI configuration or mocked frontend tests as proof that
the deployed application works. Local Node is 24.21.0; CI currently uses Node 22.
CI remains the check for the configured Node 22 environment.

## 3. Focused stabilization

For each confirmed defect: reproduce it, add a relevant failing regression test,
make the smallest fix, then rerun the affected checks.

- [x] Reconcile root and frontend READMEs with verified setup and functionality.
- [x] Resolve the search wording mismatch: the UI now promises role or company,
  matching the existing API search contract.
- [x] Address expired rate-limit bucket retention with once-per-minute cleanup.
- [x] Run a fresh dependency audit and assess affected runtime/development paths
  before selecting upgrades. Do not use `npm audit fix --force` blindly.

Keep changes independently reviewable. Profile editing, reminders, AI features,
and infrastructure expansion are outside this milestone.

## 4. Staging verification

Use disposable staging accounts and records. Do not reset or migrate a remote
database without first identifying the target and reviewing the operation.

- [x] Frontend loads and direct refresh of `/applications` works for authenticated
  and logged-out browsers. Logged-out access redirects to login.
- [x] `/api/health` and `/api/ready` succeed; production API docs are disabled.
- [x] Register, create an application, refresh, edit status, verify dashboard
  updates, log out, log in, and delete the record.
- [ ] A second account cannot list, read, update, or delete the first account's data.
- [ ] Session cookies have the expected Secure, HttpOnly, SameSite, and Path attributes.
- [x] Invalid CSRF tokens and disallowed unsafe-request origins are rejected.
- [ ] Expired sessions and unavailable API responses produce usable interface states.
- [ ] Record the tested deployment revision, date, results, and unresolved limitations.

## Initial evidence

- Working branch: `dev`; tracked working tree was clean before this work.
- Node 24.21.0 and npm 11.19.0 are available.
- Initial dependency installation was blocked by registry DNS resolution in the sandbox.
- Initial Docker check found Docker Desktop installed but its Linux engine unavailable.
- Dependency installation succeeded after allowing network access; Docker startup
  and database preparation succeeded with access to the local Docker engine.

## Local baseline results: 2026-12-03

| Check | Result |
| --- | --- |
| `npm ci` | Passed; lockfile unchanged |
| Prisma generation | Passed; CLI discovers `prisma7.config.ts` without a rename |
| Local migrations | All five applied to each of `hyrd` and `hyrd_test` |
| `npm run typecheck` | Passed for API and web |
| `npm run lint --workspace=web` | Passed |
| API tests | 89 passed across 10 files, including eight database-safety cases |
| Frontend tests | 53 passed across seven files |
| `npm run build` | API and web passed |
| Built API startup | Passed; health returned `ok`, readiness returned `ready` with database `available` |
| Negative test-runner check | Refused `postgresql://localhost/hyrd` before executing tests |
| `git diff --check` | Passed |

The API global test setup now validates the database target before loading test
suites, including rejecting a query parameter that overrides the host. This is
an accidental-target safeguard, not a substitute for dedicated test credentials
or a guarantee against a manually configured database tunnel. The frontend now
has a `typecheck` script, so the root workspace command no longer skips it.

## Dependency audit checkpoint: 2026-12-03

`npm audit --workspaces --json` reported 27 package findings: 12 moderate,
13 high, and two critical. The critical package findings were `cross-spawn`
(used by development tools) and `proxy-addr` (through Express). The
`--omit=dev` workspace audit reported 14 package findings, including both
critical findings; npm's dependency categorization alone is not proof of
runtime reachability. Review actual dependency paths and usage before treating
the audit category as deployed exposure.

Audit reports are package-level signals, not 27 demonstrated exploitable bugs
in HYRD. All findings indicate a fix is available, but compatible versions,
runtime exposure, and behavior after upgrading still need review. No dependency
versions or lockfile were changed in this pass. This supersedes the old audit
counts in the September security assessment; remediation remains open.

The sections above record the initial baseline. The follow-up results below
supersede their open dependency-remediation status.

## Stabilization results: 2026-12-03

- Fixed search wording without expanding API behavior. The existing search/filter
  tests failed with the corrected wording before the UI change, then passed.
- Added one lazy, unreferenced cleanup timer for all rate-limit buckets. It scans
  once per minute and removes expired entries, even without another request from
  the same IP. Active limits remain intact. Reset clears the timer for test isolation.
  This bounds expired-entry retention, not the number of active IPs or the work
  of one scan. Distributed rate limiting remains outside the single-instance scope.
- Added three regression tests. Expired-entry cleanup and timer lifecycle failed
  before implementation. The active-window test checks that cleanup preserves limits.
- Applied compatible dependency updates. Selected versions include `proxy-addr`
  2.0.8, `cross-spawn` 7.1.2, Prisma CLI 7.10.1, Zod 4.6.7, React Router 7.18.7,
  Vite 8.4.1, and Vitest 4.1.12/API and 5.1.2/web.
- Prisma config still pins Effect 3.20.0, so a root override scoped to
  `@prisma/config` selects patched Effect 3.22.1 in the same major version.
  Remove the override when the selected Prisma config release itself depends on
  a patched Effect version. Do not remove it merely to simplify the manifest.

| Follow-up check | Result |
| --- | --- |
| Clean `npm ci --ignore-scripts` | Passed using the updated lockfile |
| Full workspace audit | Zero reported vulnerabilities |
| Production workspace audit (`--omit=dev`) | Zero reported vulnerabilities |
| `npm test` | 92 API tests and 53 frontend tests passed |
| `npm run typecheck` | Both workspaces passed |
| Frontend lint | Passed |
| `npm run build` | Both workspaces passed, including Prisma generation |
| Test database migration status | All five migrations current with patched Prisma config |

Audit results are dated evidence, not a guarantee that every security risk is resolved.
No schema changes, hosted migrations, commits, or deployments were made.

## Existing staging probes: 2026-12-03

Target: `https://hyrd-v2-web.vercel.app` and
`https://hyrd-staging-api.onrender.com`. Deployment commit was not available from
these checks. Local changes are uncommitted and have not been deployed, so these
results describe the existing hosted application only.

| Check | Observed result |
| --- | --- |
| Frontend `/` and `/applications` HTTP probes | 200 HTML |
| Logged-out browser `/applications` refresh | Redirected to login without a routing error |
| Same-origin proxy `/api/health` | 200, `status=ok` |
| Direct API health and readiness | 200, `ok` and `ready`, database available |
| Direct API `/api/docs` and `/api/docs.json` | Both 404 |
| Guest CSRF cookie | Secure, HttpOnly, SameSite=Lax, Path=/, host-only, session cookie |
| Invalid CSRF token on unsafe request | 403, `INVALID_CSRF_TOKEN` |
| Disallowed Origin on unsafe request | 403, `ORIGIN_NOT_ALLOWED` |

## Authenticated staging smoke test: 2026-12-03

The user approved accepting Terms & Conditions for two disposable staging
accounts. A separate approval authorized deletion of the one fictional application.
All actions below were performed through the real browser and existing staging API.

| Scenario | Observed result |
| --- | --- |
| Register account A | New empty workspace displayed |
| Refresh signed-in dashboard | Session restored |
| Create fictional application | List/card displayed it and dashboard total changed from 0 to 1 |
| Edit status from Saved to Interview | Card changed and interview count changed from 0 to 1 without reload |
| Refresh and open `/applications` directly | Saved Interview status persisted and route loaded |
| Register account B after logging out A | Empty dashboard and list, with no record from A |
| Sign back in as A in the same tab | A's application returned without mixing account caches |
| Search for a nonmatching term | Correct empty filter state displayed |
| Read A's record ID while signed in as B | API displayed `Application not found` |
| Delete the authorized fictional record as A | List became empty and dashboard totals returned to 0 |
| Log out and request protected API | API displayed `Authentication required` |

Cleanup: the one disposable application was deleted and the browser was logged
out and closed. Two disposable accounts named `HYRD Smoke A` and `HYRD Smoke B`
remain in staging because the application exposes no account-deletion endpoint.
No account passwords, cookie values, or session tokens are recorded here.

Remaining staging gaps: cross-user PATCH/DELETE denial was covered by local API
tests, not sent against the hosted service. Session-cookie attributes and expiry,
deliberate API-outage/error-retry behavior, and deployed commit identification
were not verified. The narrow browser exercised navigation, empty states, and
the modal, but not a complete accessibility or responsive audit.

Release gate remains open: local dependency, cleanup, and search fixes have not
been committed or deployed. Repeat the relevant staging checks on the deployed
revision before claiming those changes work in staging.

## Review

An independent read-only review found no actionable correctness or security
issues in the scoped stabilization changes. The timer's `unref()` is present
but lacks a dedicated assertion. Direct dependency major versions were retained,
while upstream compatible updates changed some transitive major versions.

## Post-merge verification: 2026-12-03

- The user manually committed the changes as `0d637bb` and merged PR #17 into
  `main` at `bf8a7077f42bc3d0ccd8e85520753dfea8f78ed6`.
- [GitHub CI run](https://github.com/neozeph/hyrd-v2/actions/runs/47095618281)
  completed successfully for that merge. Both `Verify Web` and `Verify API` passed,
  providing the previously missing evidence for the configured Node 22 CI environment.
- GitHub deployment `8254456258` reports a successful Vercel Production deployment
  for the same commit. This is the provider environment label for the documented
  staging frontend, not a claim that HYRD has completed public-production readiness.
- The live frontend returned 200. Proxied health and readiness returned 200 with
  `ok`, `ready`, and database `available`. API docs JSON returned 404.
- Render's deployed commit is not exposed by these endpoints and remains unconfirmed.
  A healthy API does not prove the new rate-limit code is running.

Next: confirm Render's successful deployment targets `bf8a707` (or an equivalent
revision containing `0d637bb`), then repeat authenticated smoke checks against the
confirmed frontend/API release. The earlier authenticated smoke results describe
the pre-merge deployment. Expiry and outage behavior remain pending.

This record is a documentation-only follow-up left for the user's manual commit.

### After the reported Render update

The user reported that the staging API was updated. Follow-up probes returned
200 for direct and proxied health/readiness, with the database available. API
docs JSON returned 404 and unauthenticated application access returned 401.
The running commit is still not independently exposed by those endpoints.
Authenticated post-update browser checks, session expiry, and outage handling
remain pending. No new test accounts or application records were created for
these availability checks.

## M0 repeatable verification workflow: 2026-12-05

Implemented locally, not committed, pushed, or deployed:

- `npm run verify`: Prisma generation, all TypeScript checks, frontend lint,
  API/web tests, builds, browser regression, dependency audit, and diff checks.
- Audit includes both workspaces and the root, failing on moderate-or-higher advisories.
- Chromium suite runs the real local frontend/API against guarded `hyrd_test`.
  Dedicated ports 4173/3100 refuse server reuse; browser HTTP cannot contact other origins.
- Three browser scenarios cover CRUD/dashboard refresh/login, actual database
  session expiry, and controlled HTTP failure followed by real-API retry.
- Unique fictional fixture accounts are removed after each test, including failure.
  A follow-up query found zero remaining `browser-...@example.com` accounts.
- CI now defines audit/browser/type-check steps and seven-day failure artifacts.
  Actual execution of these changed CI steps remains pending a user-managed push/PR.

Evidence:

| Check | Result |
| --- | --- |
| Full local verification | 104 API tests, 53 web tests, three browser tests, types, lint, and builds passed |
| Corrected root-inclusive audit | Zero findings |
| Clean dependency installation | `npm ci --ignore-scripts` passed with the updated lockfile |
| Wrong-database negative check | Refused `hyrd` before test/server startup |
| Occupied API port negative check | Refused reuse of a live server on port 3100 |
| Mutation check | Removing stats invalidation caused the expected stale-dashboard assertion failure |
| Mutation restoration | Original query-invalidation implementation restored, browser suite passed |

The expiry test changes only its fixture's database session, not the system clock.
The failure test intercepts one stats read with HTTP 500, then removes interception
and retries against the real API. These do not certify production cookie flags,
natural browser-cookie expiry, real provider outages, or post-deployment behavior.

Review found the original audit command excluded root-only dependencies. Adding
`--include-workspace-root` resolved that finding. The final test API launcher
validates the database before imports and binds only `127.0.0.1`. A focused
read-only review found no further actionable findings. Production server behavior
was not changed by this verification slice.

## M0B application JSON export: 2026-12-05

- Implemented Settings export through authenticated `GET /api/applications/export`.
- Document shape: schemaVersion 1, exportedAt, and all owned application DTOs.
  Includes notes/dates, excludes profile, userId, password, and session fields.
- Repeatable-read batches of 50 prevent mixed snapshots. Limits are 1,000 records,
  5 MiB UTF-8 JSON, and five requests per IP per 15 minutes. A 413 response contains
  no partial application document. Successful responses are private/no-store attachments.
- Frontend validates the payload, triggers a temporary Blob download, revokes the
  object URL, aborts on unmount, and handles 401/error/retry without caching the export.
- Observed API and UI tests fail before implementation. Tests cover 101 records,
  the exact 1,000-record boundary, Unicode bytes, another owner, headers, throttling,
  malformed responses, cancellation, and limits/errors without a download.
- Real browser test parsed the downloaded file and compared it with its own created record.
- `npm run verify` passed: 111 API tests, 62 web tests, three browser scenarios,
  all type checks, lint, both builds, root-inclusive audit (zero findings), and diff check.
- Independent read-only security/correctness review found no actionable issues.

Changes are local and uncommitted while the prior PR is being reviewed. No hosted
records, dependencies, or database schema were changed. Account deletion, account
recovery, unrestricted large exports, import/restore, and post-deployment evidence remain pending.

## M0B reauthenticated account deletion: 2026-12-05

- Added `DELETE /api/auth/account`, deriving the target from the authenticated
  session and accepting only the current password and exact `DELETE` confirmation.
- Preserved Origin/CSRF checks. Five requests per IP per 15 minutes use the existing
  in-memory limiter. Wrong passwords return 403 without invalidating the session.
- A password-hash-conditioned user deletion uses existing database cascades to
  remove applications and all sessions atomically. Successful responses clear both
  cookies. The frontend clears auth/application cache without another logout call.
- Settings uses a native modal dialog with safe initial focus, Escape cancellation,
  input reset, disabled pending controls, and explicit uncertain-network messaging.
- API regression first failed with 404 at the missing endpoint. After implementation,
  cases passed for cascades, other-user isolation, all-session revocation, cookie
  clearing, wrong password, strict bodies, CSRF, foreign Origin, expiry, and limits.
- Browser regression first failed because Settings lacked the action, then passed
  against real local API/PostgreSQL. Native focus/Escape behavior was observed in
  Chromium. Frontend unit tests simulate responses and do not establish hosted behavior.
- `npm run verify` exited 0: 114 API tests, 65 frontend tests, four browser journeys,
  type checks, lint, production builds, zero dependency vulnerabilities, and diff checks.
- Independent read-only code review reported no findings.

No dependencies, schema migrations, hosted data, or Git staging/commits were changed.
Manual commit, CI run, deployment, and authorized disposable-account staging deletion
remain pending. Deletion removes active database records, not backups or exported files.

## Limited-beta recovery disclosure: 2026-12-05

- Owner decided password recovery is needed before a wider public release but
  deferred for now. Registration now states the lack of recovery before its form.
  This is a notice, not an invitation-only registration restriction.
- Public draft privacy/terms copy describes export, deletion scope, and unavailable
  recovery. Privacy contact and configured backup retention remain unresolved.
- The longer registration page exposed top clipping on short desktop screens.
  The new regression failed with the heading at y=-116.03125 on a 1280x500 viewport,
  then passed after registration-only safe centering. Mobile390x844 also passed.
  Bottom-edge checks round fractional CSS coordinates to whole pixels.
- Verification: 65 frontend tests passed, frontend lint passed, browser-test type
  check passed, final frontend production build passed, all five local browser
  journeys passed, and `git diff --check` passed. Read-only review found no issues.
- The browser harness initially could not start because Docker was offline.
  Started the existing local Docker/PostgreSQL environment and closed the temporary
  Vite layout server before rerunning the dedicated harness successfully.

No API behavior, database schema, dependency, or hosted data changes. API test suites
were not rerun for this frontend/copy change. Manual commit and deployment remain
pending. Suggested single commit for this related slice, including the prior draft-page
updates: `feat: disclose beta recovery limitations before registration`.

## M1.1 follow-up planning: 2026-12-05

- Started from clean `dev` at `1e49aec`. The user reports the previous slice deployed.
  That report is not an independently observed hosted browser result.
- Added independent optional nextAction (trimmed, 1–200 characters) and followUpDate
  (calendar YYYY-MM-DD, years 0001–9999) through existing application CRUD and export.
  Omitted updates preserve values. Null clears each field. The drawer's Clear follow-up
  prepares both fields for clearing, then requires Save changes.
- Dashboard queue filters the authenticated owner's complete dataset before pagination,
  includes due-today and overdue dates across all statuses, and sorts by date/id.
  Browser-local today refreshes every 30 seconds and on focus/visibility events.
  No email/background reminder service or new dependency was added.
- The nullable-column/index migration was guarded and applied only to local hyrd_test.
  Development hyrd and hosted databases were not migrated. Deployment must apply
  `20261205000000_add_application_follow_ups` before starting the new API, then deploy web.
- API regressions failed first on unrecognized fields and 400 instead of 201.
  They now cover valid/invalid calendar dates, bounds, persistence, clear/preserve,
  export, due filtering before pagination, and cross-user read/write rejection.
- Browser regression failed first on absent Follow-ups UI. It now advances a Los
  Angeles clock through future/today/overdue, reschedules, refreshes, exports, clears,
  and observes the database result after the saved detail view confirms completion.
- A pagination regression caught controls disappearing while the next page loaded.
  Controls now remain mounted with pending actions disabled. The suite also covers
  returning from an emptied last page, empty/loading/error/retry, expired-session
  callback, and malformed follow-up responses. Frontend response mocks do not prove
  deployed behavior.
- Independent review caught misplaced OpenAPI query docs and a disconnected drawer
  opener after rescheduling. Both were fixed. A browser regression first failed on
  lost focus, then passed with a stable queue focus fallback. Follow-up review found
  no concrete remaining findings.
- First full verification exposed a new browser test reading the DB before Save
  completed. Added an observable saved-view wait, preserving the database assertions.
- Final `npm run verify` exited 0: 124 API tests, 69 frontend tests, six local browser
  journeys, type checks, lint, builds, zero dependency vulnerabilities, and diff checks.

Manual commit, hosted migration, CI, deployment, and deployed acceptance remain
pending. Commit the migration, API/web implementation, tests, and related docs as
one coherent slice: `feat: add application follow-up planning`. No files were staged
or committed by the agent. M1.2 job-description snapshots remain the next product task.

## M1.2 job-description snapshots and deadlines: 2026-12-05

- Started from clean `dev` at `1589472`. Added optional pasted plain text (20,000
  Unicode code points), independent HTTP/HTTPS source (2,000 code points), server-only
  capture time, and independent date-only application deadline. No page fetching,
  HTML rendering, AI service, dependency change, or hosted write was introduced.
- Text/source replacement updates the snapshot and capture time together. Unrelated
  changes preserve snapshot metadata. Clearing description clears all three fields.
  An additive database CHECK prevents incomplete snapshot metadata. Deadline clearing
  is independent. Detail/export carry full text, while list queries omit that column.
- Migration `20261205010000_add_job_description_snapshots` was guarded and applied
  only to local hyrd_test. Existing rows retain null fields. Local development hyrd
  and hosted databases were not migrated. Deployment order: confirmed-target migration,
  API, then frontend. The user performs commits/deployment manually.
- Schema regressions failed first on unrecognized fields. API cases failed with 400
  instead of 201 after the offline Docker environment was restarted. Implemented
  behavior passed persistence, server time, source independence, list omission,
  export, clearing, invalid input, and foreign read/write/export checks.
- Frontend parser regressions first failed because new fields were discarded and
  malformed metadata accepted. They now preserve full snapshots and summaries and
  reject invalid dates, timestamps, unsafe URLs, blank/oversized/null-byte text.
- Browser regression failed first on missing Job description UI, then exposed a
  prefilled textarea's implicit-label lookup problem during re-edit after refresh.
  Explicit separate label/id fixed it without changing the test's selector or timeout.
  The final journey observes literal HTML-looking text without DOM injection/external
  requests, source/capture preservation, deadline, refresh, replacement, export, and clear.
- Read-only review proposed a Unicode-length mismatch. Installed Zod 4.6.7 probes
  and real API/database tests disproved it. The reviewer withdrew the finding after
  checking the implementation. Added regressions at 20,000/20,001 description code
  points and 2,000/2,001 source code points. No actionable review findings remain.
- Final `npm run verify` exited 0: 130 API tests, 80 frontend tests, seven browser
  journeys, type checks, lint, production builds, zero audit vulnerabilities, and diff checks.

Only local results are established. Manual commit, hosted migration, CI, deployment,
and deployed acceptance remain pending. Commit implementation, migration, tests, and
related docs together: `feat: save job descriptions and application deadlines`.
Next roadmap product slice is M1.3 transactional status history, not implemented here.
