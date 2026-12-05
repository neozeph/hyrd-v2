# Application JSON export plan

Goal: let a signed-in user download their applications from Settings without
exposing other users' data or authentication fields. Implements the first M0B
data-portability slice in [the roadmap](../../product-roadmap.md).

## Decisions

- Reuse the existing application route/controller/service/repository and mapper.
- `GET /api/applications/export` returns `{schemaVersion: 1, exportedAt, applications}`.
  It ignores no filters: unexpected query parameters are rejected.
- A consistent read-only database snapshot, fetched in batches of 50, includes
  all owned records up to 1,000 applications and a 5 MiB UTF-8 JSON response.
  Over-limit requests fail entirely with 413, never a silently truncated download.
- Five export requests per IP per 15 minutes on the existing single-instance limiter.
- Response is private/no-store and uses an attachment filename without user input.
- Settings uses the shared credentialed API client, validates the response, and
  starts a local JSON download. No query-cache persistence. Leaving Settings aborts
  the request. 401 responses end the local authenticated session.
- Applications only. No profile/account backup, file storage, CSV, import, deletion,
  new dependencies, schema migrations, or hosted writes in this slice.

## Steps

1. Add failing API tests: authentication, empty document, ownership/field selection,
   more than a normal page, strict query handling, resource limits, and headers.
2. Implement bounded repeatable-read export in the existing layers.
3. Add failing Settings tests for download, error/retry, pending state, and abort.
   Implement the accessible export control and transient download handling.
4. Add a real browser download check, parse the JSON file, and compare it to the
   application created in the existing journey.
5. Document the endpoint and beta limits, run verification and security review,
   update lessons, and leave commits to the user.

Acceptance: correct complete export within the documented limits, no other-owner
records or password/session fields, no partial file on failure, no late download
after navigation, and a verified browser-generated file. Existing PR files are
not staged, committed, pushed, or deployed by the agent.

## Results

- All five steps implemented locally. No schema migration or new dependency.
- API/UI regressions were observed failing before implementation and then passed.
- Full `npm run verify` passed: 111 API tests, 62 frontend tests, three browser
  scenarios including the real downloaded file, types, lint, builds, and zero audit findings.
- Read-only review found no actionable security/correctness findings.
- Commit/PR/hosted verification remain for the user-managed release workflow.
