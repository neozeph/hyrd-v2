# HYRD lessons learned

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
