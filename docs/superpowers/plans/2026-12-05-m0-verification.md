# M0 verification implementation plan

Goal: one repeatable verification entry point and an isolated browser regression
suite for the existing application. Implements M0A in [the roadmap](../../product-roadmap.md).
The user authorized implementation. Git staging, commits, and deployment remain manual.

## Scope and constraints

- Preserve the existing API/frontend architecture and earlier uncommitted work.
- Add Playwright as a development-only browser test dependency, Chromium only.
- Real local API + PostgreSQL for successful journeys. Use `hyrd_test` only and
  the existing database guard. Never use hosted URLs or a development database.
- Dedicated frontend/API ports 4173/3100, refuse server reuse, one worker, no retries.
- Delete only the fictional users created by this suite, including on failure.
- Retain failure artifacts locally, ignored by Git. CI artifacts contain fictional data.

## Tasks

1. Add browser configuration/guarded API launcher, E2E TypeScript checking, and
   an outcome-based registration/CRUD/logout/login test. Add explicit session-expiry
   and API-error/retry cases. No production behavior changes are planned.
2. Prove the suite detects a broken observable result: temporarily omit dashboard
   stats invalidation, expect the CRUD test to fail, restore it, then rerun successfully.
   Never keep the deliberate defect or weaken an assertion to make it pass.
3. Add `test:e2e`, `audit`, `typecheck:e2e`, and sequential `verify` scripts.
   Verification assumes the documented local database/browser setup is complete.
4. Add an audit CI step and browser checks to the existing PostgreSQL API job,
   after API tests complete. Install Chromium and upload failed-test artifacts only.
5. Run the complete verification command, focused safety checks for a wrong
   database and occupied ports, and a read-only review. Update E2E/setup/lesson docs.

## Acceptance and limits

- CRUD checks assert persistence and visible dashboard/list updates with no mocked success responses.
- Expiring a real local session causes login redirection.
- An injected HTTP failure produces a usable error/retry flow after the real API resumes.
- A wrong database fails before server startup or data cleanup.
- CI configuration is validated locally where possible. Hosted execution is pending until pushed.
- This does not complete post-deployment staging verification or public account controls.

## Results

- Implemented all five tasks locally. `npm run verify` passed after a clean install:
  104 API tests, 53 frontend tests, three browser tests, type checks, lint, builds,
  root-inclusive dependency audit (zero findings), and diff check.
- Mutation check failed on the intended stale-dashboard count and source was restored.
- Wrong-database and occupied-port checks both refused execution as intended.
- Fictional browser accounts were cleaned. API launcher is loopback-only.
- Review's root-audit omission was fixed; subsequent focused review was clear.
- Hosted CI and deployed-revision checks remain pending the user's manual Git workflow.
