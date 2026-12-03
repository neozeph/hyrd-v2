# HYRD end-to-end testing

## What this proves

An end-to-end (E2E) test performs a user task through the browser and checks the
result across the connected system. In HYRD: browser → Express API → Prisma →
PostgreSQL → updated browser view. A smoke test is a short selection of essential
checks after startup or deployment. It can be manual or automated.

Passing a scenario provides evidence for that scenario in the tested environment.
It does not guarantee that every behavior works.

## Current coverage and limits

| Check | Exercises | Does not establish |
| --- | --- | --- |
| Frontend Vitest/Testing Library tests | React behavior with simulated API responses | Actual API, database, or deployed cookies |
| API unit tests | Logic such as validation and authentication services | Complete browser requests or production configuration |
| API integration tests | Express requests and local PostgreSQL | Browser cookie rules, CORS enforcement, or hosted routing |
| Built API health/readiness probes | Process availability and a minimal database query | Registration, CRUD, or the full browser journey |
| Browser checks with real API/database | The selected connected user journeys | Untested scenarios or other environments |

HYRD currently has no committed browser automation suite or `test:e2e` script.
The scenarios below are a manual checklist, not a claim that automation exists
or that the checks have passed. Current evidence lives in
[verification-checkpoints.md](verification-checkpoints.md).

## Local preparation

Follow the [root setup](../README.md) to install dependencies, create ignored
environment files, start PostgreSQL, and apply migrations. Then run in separate terminals:

```powershell
npm run dev:api
npm run dev --workspace=web
```

The default browser origin is `http://localhost:5173`; the API is
`http://localhost:3000`. Use disposable local accounts and fictional applications.
Manual development-server checks use `hyrd`, so remove only the records created
for the check. API automated tests use `hyrd_test` and delete test records.
Never redirect the automated test runner to the development database for convenience.

## Essential browser scenarios

Record expected outcomes before testing. Do not mark a row passed without observing it.

| Scenario | Expected outcome |
| --- | --- |
| Register and refresh | Authenticated account remains signed in |
| Create an application | New record appears in the list and dashboard totals |
| Edit status to interview | Record and interview count update without a reload |
| Refresh after saving | Saved values persist from PostgreSQL |
| Search, filter, sort, and paginate | Results match the API contract, with correct page transitions |
| Delete with confirmation | Record disappears and totals update |
| Log out and log back in | Protected data is inaccessible while logged out and restored after login |
| Switch between two disposable users | Each user sees only their records, including after cached views were populated |
| Session expires | Protected data is cleared and the interface returns to authentication |
| API fails or responds slowly | Loading, error, and retry states work without duplicate submissions |
| Empty account and narrow screen | Empty state, navigation, drawer, keyboard focus, and controls remain usable |

Server ownership must also be checked through API tests: hiding another user's
record in the interface alone does not prove that its ID cannot be requested.

## Staging-specific checks

Read [deployment-architecture.md](deployment-architecture.md) for the intended
same-origin `/api/*` proxy. Identify the deployed revision and environment first.
Use disposable staging accounts and only the records created for the test.
Obtain authorization for hosted writes when it has not already been provided.
Do not reset hosted data or run migrations as part of an ordinary smoke test.

- Verify direct refresh on `/applications` and correct API proxy routing.
- Verify registration, refresh, CRUD, logout, and account isolation with the real API.
- Verify intended Secure, HttpOnly, SameSite, Path, and expiry cookie attributes.
- Verify disallowed unsafe-request origins and invalid CSRF tokens are rejected.
- Check health/readiness and that production API documentation is disabled.
- Record deployed-only failures separately from local failures.

Do not copy secrets, session tokens, or private records into screenshots, reports,
fixtures, or commits. Follow the browser tool's manual sign-in requirements for
personal accounts. Do not install a browser framework as part of reading this guide.

## Evidence and future automation

For each check, record date, revision, environment, action, expected result,
observed result, and pass/fail/pending status. Use sanitized evidence. A manual
browser probe is useful evidence but is not a repeatable automated regression suite.

When browser automation is explicitly in scope, choose the smallest harness,
use isolated fictional data, stable accessible selectors, and condition-based
waits. Keep simulated-response browser tests separate from real API/database
tests. Verify that each new test detects its target failure. Do not claim
staging acceptance from a mocked or local suite.
