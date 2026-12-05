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

HYRD includes a local Chromium suite under `e2e/`, configured by
`playwright.config.ts`. Current evidence lives in
[verification-checkpoints.md](verification-checkpoints.md). The manual checklist
below covers more than the seven automated scenarios and must not be marked
complete merely because the suite passes.

## Automated local regression

After the [root database/environment setup](../README.md), install Chromium once:

```powershell
npx playwright install chromium
```

Linux CI uses `npx playwright install --with-deps chromium` to include OS libraries.
Then run from the repository root:

```powershell
npm run test:e2e
```

The suite loads `apps/api/.env.test` if present. Explicit process environment values
take precedence, so an inherited wrong database causes a refusal rather than a
silent switch. CI supplies test variables directly. The existing guard requires
`NODE_ENV=test` and local PostgreSQL `hyrd_test` before servers or tests start.

Playwright starts and stops the real API on `127.0.0.1:3100` and Vite on
`127.0.0.1:4173`. Both ports must be free. It refuses existing-server reuse and
overrides the browser API URL with the dedicated local API origin. Browser HTTP
requests to other origins are blocked and fail the test. Service workers are disabled.
`e2e/package.json` scopes ESM to the browser tests for compatibility with Prisma's client.

Seven scenarios currently cover:

1. Registration, create/update/delete, persisted data after refresh, immediate
   dashboard counts, protected deep-link refresh, logout, and login. The journey
   also downloads JSON from Settings, parses the real file, and checks its owned application content.
2. Expiry of the test account's actual database session and login redirection.
3. A deliberately injected HTTP 500 on the stats read, followed by retry against
   the restored real API. Only the failure is simulated, not successful CRUD responses.
4. Account deletion with password reauthentication, typed confirmation, initial
   cancel focus, Escape/reset/focus restoration, wrong-password recovery, and
   database checks that the account, applications, and sessions were removed.
5. Registration at mobile and short desktop sizes. The beta/recovery notice,
   heading, and submit control remain reachable without horizontal page overflow.
   This layout check does not submit registration or prove invitation restrictions.
6. Follow-up creation, due-today and overdue classification across device-local
   midnight with a controlled Los Angeles browser clock, rescheduling, refresh,
   export round trip, clearing, and focus fallback after the queue opener disappears.
   The clock controls the browser, not API session expiry or the PostgreSQL clock.
7. Pasted job-description storage as literal text, independent source/capture metadata,
   date-only deadline, editing after refresh, replacement, export, and clearing. HTML-looking
   text must not create DOM elements or trigger external requests. The source is not fetched.

One worker and zero retries keep results reproducible. Every test uses a unique
fictional account and deletes only that account, with database cascade cleanup,
even on failure. Do not run API integration tests and browser tests concurrently:
the API suite resets application records. `npm run verify` orders them sequentially.
Do not run these tests against hosted environments or replace fixtures with real data.

Debug a single case with `npm run test:e2e -- -g "registers, persists CRUD"`.
Failure traces/screenshots are retained in ignored `test-results/`. They can contain
fictional passwords and session tokens, so never reuse real credentials or commit
artifacts. CI retains failure artifacts for seven days. Inspect a local trace with
`npx playwright show-trace test-results/<failed-test>/trace.zip`.

`npm run typecheck:e2e` checks the harness, API launcher, and browser test types.
The full `npm run verify` also checks application types, lint, tests, builds,
the dependency audit, and whitespace. Database migrations and browser installation
are explicit setup prerequisites, not automatic side effects of verification.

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
| Delete account after reauthentication | Wrong password preserves the account. Correct confirmation removes its applications and all sessions and returns to login |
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
