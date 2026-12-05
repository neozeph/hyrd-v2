# HYRD lessons learned

## 2026-12-05: A saved snapshot is a user record, not a verified webpage

**Concept:** Saving pasted text preserves what the user supplied. Its source URL is
a reference, and its server timestamp records the save operation. Neither proves
what the employer published. Separate source metadata keeps an ordinary Job URL
edit from silently rewriting the saved copy's provenance.

**HYRD example:** Snapshot text, source, and capture time update or clear together.
The database checks their consistency. Plain-text rendering keeps HTML-looking
content literal. The local browser test observed save, refresh, re-edit, replacement,
export, and clearing without fetching the source. Deadline dates remain independent.

**Observed UI lesson:** A prefilled textarea nested in its label made exact label
lookup include the initial text. The same browser test failed during re-edit, then
passed after linking a separate label and textarea ID. A field looking correct
does not establish that its accessible label remains usable.

**Question:** Why not render the pasted description as HTML?
**Answer:** Untrusted markup could create unwanted elements or execute code. React
text rendering preserves readable content without interpreting tags.

**Question:** Should every review finding be implemented immediately?
**Answer:** No. Verify it against installed code and observable behavior. A proposed
Unicode-length mismatch was disproved with installed Zod 4.6.7 and real HTTP/database
tests accepting 20,000 emoji in a description and rejecting 20,001. Boundary tests
now protect that behavior. Understanding remains unconfirmed until the user responds.

## 2026-12-05: Calendar dates are different from instants

**Concept:** A follow-up on December 6 is a calendar date, not midnight in a particular
timezone. Turning it into a local timestamp can shift its displayed day elsewhere.

**HYRD example:** Follow-up dates use PostgreSQL DATE and `YYYY-MM-DD` in API responses
and exports. The browser sends its current local date to the owner-scoped due filter.
Filtering happens before pagination, so older pages cannot hide matching records.
All statuses remain visible until a follow-up is rescheduled or cleared.

**Observed evidence:** Schema tests reject impossible dates. API integration tests
cover preservation, clearing, export, due filtering, pagination, and cross-user
rejection. The local browser journey advances a Los Angeles clock across midnight
and observes future, due-today, and overdue states without changing the stored date.
Review also identified the need for a stable keyboard-focus fallback when rescheduling
removes the button that opened the editor.

**Question:** Why not fetch the latest five applications and filter due items there?
**Answer:** A due follow-up could be on another page. The server must filter the
authenticated user's complete set first, then sort and paginate the matches.

**Question:** Does saving a follow-up send an email?
**Answer:** No. This feature is an in-app plan. Email delivery and abuse controls
would require separate implementation. Understanding remains unconfirmed.

This is our shared learning log. Add a short entry after a meaningful development
milestone, not after every edit. Record the concept, HYRD example, evidence or
limitation, and one understanding question. Do not store credentials or private data.
Questions remain open until the user answers them.

## 2026-12-03: Test data must be disposable

**Concept:** Automated tests create and delete data to start from known conditions.
A separate database prevents test cleanup from deleting development records.

**HYRD example:** Local development uses `hyrd`. API tests use `hyrd_test`.
The test runner checks the environment and database target before loading suites,
including rejecting a query parameter that overrides the host.

**Evidence:** The runner rejected a development-database URL. The recorded API
baseline passed 89 tests, including eight safety checks. A guard reduces accidental
targeting but does not replace separate database credentials or environment review.

**Understanding question:** What could happen if test cleanup ran against `hyrd`?

## 2026-12-03: Different checks answer different questions

**Concept:** A unit test checks a small piece of logic. An integration test checks
connected components. An E2E test checks a user task through the browser and
connected application. A smoke test checks a small set of essential behaviors.

**HYRD example:** Frontend tests simulate API responses. API integration tests
exercise Express and PostgreSQL. A browser check verifies that creating an
application saves it and updates the visible list and dashboard.

**Limitation:** Simulated API success cannot detect a wrong deployed API URL,
blocked session cookie, missing migration, or broken frontend proxy.
Passing tests provide evidence for tested cases, not certainty about every case.

**Understanding question:** Which check could catch a cookie blocked only in the deployed browser?

## 2026-12-03: Establish a baseline before changing behavior

**Concept:** A baseline records the current state so later failures can be compared
with known results. A tool command's name alone does not establish its coverage.

**HYRD example:** The root TypeScript command originally skipped the frontend
because that workspace had no `typecheck` script. Adding the script made the
root command check both workspaces.

**Evidence:** Recorded results are 89 API tests, 53 frontend tests, both TypeScript
checks, frontend lint, and both builds passing. Built API health and database
readiness also passed. These are dated local results, not a verified staging release.
See [verification-checkpoints.md](verification-checkpoints.md) for the record.

**Understanding question:** Why inspect which workspace scripts run rather than trusting a root command's name?

## 2026-12-03: Investigate before changing configuration

**Concept:** A suspected issue needs reproduction. A surprising filename is not
enough evidence to rename a working configuration.

**HYRD example:** Prisma successfully discovered `prisma7.config.ts` and generated
the client without an explicit configuration argument. No rename was needed.

**Understanding question:** What evidence would justify changing a configuration file that currently works?

## 2026-12-03: A vulnerability audit is a starting point

**Concept:** An audit flags affected package versions. We still need to examine
dependency paths, actual usage, available patches, and upgrade compatibility.

**HYRD example:** The audit recorded 27 package findings, including two critical.
`proxy-addr` is brought in by Express. Other findings involve development tooling.
These counts do not mean 27 demonstrated exploitable bugs in HYRD.

**Follow-up evidence:** Compatible updates and a scoped Effect override reduced
both workspace audit results to zero findings. Clean installation, both builds,
TypeScript, lint, 92 API tests, and 53 frontend tests passed. No hosted release
has been verified with those updates yet.

**Understanding question:** Why should we inspect an upgrade instead of blindly running `npm audit fix --force`?

## 2026-12-03: Persistence and visible results are separate checks

**Concept:** Saving a record proves database persistence. The user task can still
fail if the interface does not show the saved result.

**HYRD example:** After creating or editing an application, TanStack Query must
refresh the relevant cached lists and dashboard counts. A stale count can be a
frontend refresh problem even when the API saved the correct status.

**Discussion:** The user correctly identified that an unchanged dashboard means
the complete task has not passed. The reason was explained using cached data.
The user's understanding of that reason has not yet been confirmed.

**Understanding question:** What two results should we check after changing an application's status?

## 2026-12-03: Expiration must also release resources

**Concept:** An entry can stop being valid without being removed from memory.
An expiry rule and a cleanup mechanism solve different problems.

**HYRD example:** The rate limiter already reset expired windows on new requests,
but retained entries for IPs that never returned. One timer now removes expired
entries every minute while preserving active request limits.

**Evidence:** Tests observed missing eviction before the fix, then passed after
the change. Cleanup does not make the in-memory limiter suitable for multiple servers.

**Understanding question:** Why is resetting an expired entry on its next request insufficient cleanup?

## 2026-12-03: Verify the connected task and name its limits

**Concept:** A browser smoke test checks an actual user journey. Record the
environment and observed outcomes so its evidence is not confused with a different release.

**HYRD example:** On existing staging, registration survived refresh. Creating
one fictional application changed the total to one. Editing its status to
Interview changed the interview count immediately, without reloading. Approved
deletion returned the totals to zero. A second account could not list the record
or read it by ID.

**Limitation:** These results exercise the existing deployment, not our uncommitted
local fixes. Browser checks did not cover natural session expiry, outage retry,
or cross-user update/delete requests. Two disposable test accounts remain.

**Understanding question:** Why must we repeat relevant staging checks after deploying the local fixes?

## 2026-12-03: Match release evidence to the commit

**Concept:** A merge, a passing CI run, a successful deployment, and a healthy
service each answer different questions. Record the commit each result belongs to.

**HYRD example:** PR #17 merged as `bf8a707`. Both GitHub CI jobs passed and Vercel
reported successful deployment of that commit. The API was healthy, but its
health response did not identify which Render revision was running.

**Understanding question:** Why can an old API deployment pass a health check after new code is merged?

## 2026-12-05: Scope a useful product within a free budget

**Concept:** Free-to-use features can still consume paid infrastructure. Choose
the simplest processing and delivery method that meets the user's actual need.

**HYRD example:** A due-today follow-up view needs stored dates and a query, not
an always-running reminder worker. Resume term comparison can run in the browser
without transmitting a resume or calling a paid model. These are proposed features,
not implemented behavior. See [the product roadmap](product-roadmap.md).

**Question:** Is keyword coverage the same as an employer's ATS evaluation?
**Answer:** No. It only reports which chosen terms appear in the text. It cannot
prove suitability, validate achievements, or predict an employer's screening result.

## 2026-12-05: Validate against storage and product rules

**Concept:** A request can be valid JSON but still violate database limits or the
product's rules. Server validation should reject it before a database operation.

**HYRD example:** A 201-character company passed validation, reached a
200-character column, and produced a 500 response. Regression tests reproduced
that failure. The shared create/update schemas now reject it with a client error.
Job links are also restricted to HTTP/HTTPS. The full API suite passed 104 tests.

**Question:** Why isn't the 100 KB request-body limit enough?
**Answer:** It caps the whole request size, not each field's allowed content.
A 201-character company fits inside that request cap but still exceeds its column.

## 2026-12-05: A useful browser test must detect a broken result

**Concept:** A passing browser script is meaningful only if it would fail when
the behavior it protects breaks. Test the observable result, not just button clicks.

**HYRD example:** The new browser journey creates an application and checks that
the dashboard total changes. Temporarily removing stats-cache invalidation made
that check fail on the stale count. The original implementation was restored and
the suite passed. The suite also covers server-side session expiry and read-error retry.

**Question:** Why run API integration and browser tests sequentially?
**Answer:** Both use `hyrd_test`, and the API suite resets application records.
Concurrent runs could delete the browser's fixtures and produce misleading failures.

**Question:** Why does the audit command include the workspace root?
**Answer:** The browser runner is a root development dependency. Auditing only
`apps/*` workspaces can omit root-only dependencies.

## 2026-12-05: Export only the data the server authorizes

**Concept:** Data ownership must be enforced before records leave the server.
Filtering a downloaded file in the browser is too late to prevent disclosure.

**HYRD example:** The JSON export selects the authenticated user's application
records and maps explicit public fields. It excludes account/authentication data,
uses private/no-store headers, and reads a consistent snapshot in small batches.
Record and UTF-8 byte limits return an error rather than an incomplete backup.

**Question:** Why not export a database row directly?
**Answer:** Database fields are not automatically safe to disclose. An explicit
export contract keeps internal ownership fields and future sensitive additions
out of the download unless deliberately reviewed.

## 2026-12-05: Reauthenticate before irreversible account changes

**Concept:** Being signed in identifies the session. Reauthentication asks for
the current password again before a consequential action. Typed confirmation
reduces accidental deletion but cannot replace server-side password verification.

**HYRD example:** Account deletion uses the session's owner, verifies the password,
and conditionally deletes that user's row. Existing PostgreSQL cascades remove
applications and all sessions in the same operation. API tests observed account
isolation and session revocation. A real local browser test observed cancellation,
wrong-password recovery, and successful deletion. Hosted behavior remains unverified.

**Question:** Why not delete applications and sessions in separate requests?
**Answer:** A failed request could leave a partially deleted account. Database
cascades keep the related deletions atomic, meaning they succeed or fail together.

**Question:** Does a failed network response prove the account was kept?
**Answer:** No. The server might have completed deletion before the response was
lost. The UI explains the uncertainty and does not automatically retry deletion.

Understanding remains unconfirmed until the user responds.

## 2026-12-05: Disclose deferred features before users depend on them

**Concept:** Deferring password recovery is a release decision with a user consequence.
Users need to know before registration that forgetting a password may lose access
to their saved applications. A notice communicates a limitation but does not implement
recovery or restrict registration to invited users.

**Observed layout lesson:** Adding the notice exposed clipped registration content
on short desktop screens. The browser regression failed with the heading 116 pixels
above the viewport even after attempting to scroll to it. Registration now uses safe
centering, which starts oversized content at the top so every field remains reachable.

**HYRD decision:** The owner wants password recovery, deferred until later and required
before a wider public release. Registration now shows the current limitation before
the form. Privacy contact and backup retention remain unresolved.

**Question:** Does this beta notice provide password recovery?
**Answer:** No. It makes the missing feature visible. Secure recovery still needs its
own implementation, delivery checks, and abuse protections.

Understanding remains unconfirmed until the user responds.

## 2026-12-05: Product behavior and operational promises need different evidence

**Concept:** Code can show what an account-deletion request removes. It cannot
establish a hosting provider's configured backup retention or the owner's privacy
contact. A public notice should distinguish confirmed behavior from unresolved facts.

**HYRD example:** The public draft pages describe application export, active-database
deletion, session revocation, and unavailable password recovery. Backup retention and
contact details remain explicitly unconfirmed. The owner's report of deployment is
recorded separately from independently observed staging results.

**Question:** Does deleting a database account prove all backup copies disappeared?
**Answer:** No. Backups have a separate retention lifecycle that must be verified
against the configured hosting service. HYRD's delete action does not remove them.

Understanding remains unconfirmed until the user responds.
