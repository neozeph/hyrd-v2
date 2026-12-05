# Hyrd

[![CI](https://github.com/neozeph/hyrd-v2/actions/workflows/ci.yml/badge.svg)](https://github.com/neozeph/hyrd-v2/actions/workflows/ci.yml)

Hyrd is a personal job-application tracker for organizing opportunities, monitoring application progress, and preparing for interviews.

The project includes a TypeScript REST API and a React frontend. The current
milestone is establishing a reproducible, verified MVP before adding features.
See [verification checkpoints](docs/verification-checkpoints.md) for progress.

## Current Features

- Registration, login, logout, and HTTP-only cookie sessions
- User-owned applications and protected frontend routes
- Private, versioned JSON application export from Settings
- Optional next actions and calendar-date follow-ups, with a paginated due/overdue dashboard queue
- Saved plain-text job descriptions with source/capture metadata and optional date-only deadlines
- Account deletion with current-password verification and typed confirmation
- React dashboard, application views, and create/edit/detail drawer
- Create, retrieve, update, and delete job applications
- Search by company or position
- Filter applications by status
- Sort application results
- Paginate application results
- PostgreSQL persistence
- Runtime validation with Zod
- Interactive OpenAPI documentation
- Structured HTTP logging
- Security headers and controlled CORS
- Separate development and test databases
- Automated integration tests
- GitHub Actions continuous integration

## Technology

### Backend

- Node.js
- Express
- TypeScript
- Zod
- Prisma ORM
- PostgreSQL
- Pino
- Swagger UI

### Testing and Quality

- Vitest
- Supertest
- GitHub Actions
- TypeScript strict mode

### Frontend

- React
- Vite
- TypeScript
- TanStack Query
- Tailwind CSS

## Architecture

The API follows a layered architecture:

```text
HTTP Request
    ↓
Route
    ↓
Controller
    ↓
Service
    ↓
Repository
    ↓
Prisma
    ↓
PostgreSQL
```

Application module responsibilities:

```text
application.routes.ts       HTTP route definitions
application.controller.ts   Request and response handling
application.service.ts      Business logic
application.repository.ts   Database operations
application.schema.ts       Runtime validation
application.types.ts        TypeScript contracts
application.mapper.ts       Database-to-API conversion
```

## Requirements

- Node.js 22 or newer
- npm
- Docker Desktop
- Git

## Installation

Clone the repository:

```bash
git clone https://github.com/neozeph/hyrd-v2.git
cd hyrd-v2
```

Install dependencies:

```bash
npm install
```

## Environment Setup

Copy the API environment example:

```powershell
Copy-Item apps/api/.env.example apps/api/.env
```

Copy the test environment example:

```powershell
Copy-Item apps/api/.env.test.example apps/api/.env.test
```

The local defaults expect PostgreSQL on port `5432`.

Copy `apps/web/.env.example` to `apps/web/.env.local` for the frontend.
Copy examples only when the destination does not already exist.
Never commit `.env`, `.env.test`, or `.env.local`.

### Cookie Authentication Security

HYRD uses HTTP-only session cookies. The browser cannot read the session token,
and frontend requests include credentials through the shared API client.

State-changing API requests also require a CSRF token:

1. The frontend calls `GET /api/auth/csrf` with credentials.
2. The API sets a host-only CSRF cookie and returns the signed token as JSON.
3. The frontend keeps the token in memory and sends it as `X-CSRF-Token` on
   `POST`, `PUT`, `PATCH`, and `DELETE` requests.

Logged-out browsers receive guest CSRF tokens for login and registration. After
login or registration, HYRD clears the guest token so the next unsafe request
bootstraps a new token bound to the current session cookie through a one-way
HMAC. A token issued for one authenticated session cannot be reused with another
session, and the raw session token is never included in CSRF responses.

CORS, SameSite, and CSRF each solve different problems:

- CORS restricts which browser origins can read credentialed API responses.
- SameSite controls when cookies are sent during cross-site navigation or
  requests.
- CSRF tokens prove that an unsafe request came from HYRD's frontend code, not
  only from a browser that happens to hold a valid cookie.

Production settings:

- Use `NODE_ENV=production`.
- Set `CLIENT_ORIGIN` to the deployed frontend origin.
- Set `ENABLE_API_DOCS=false` or leave it unset in production unless API
  documentation should be intentionally exposed.
- Set `CSRF_SECRET` to a long random secret, at least 32 characters.
- Keep `TRUST_PROXY=false` locally. Use `TRUST_PROXY=1` only when the API runs
  behind exactly one trusted deployment proxy.
- Use `COOKIE_SAME_SITE=lax` for same-origin or same-site deployments when it
  works for the chosen hosting setup.
- Use `COOKIE_SAME_SITE=none` only when the frontend and API are cross-site
  HTTPS origins. Production cookies are `Secure` automatically.
- Do not set a broad cookie domain by default. Host-only cookies are safer for
  the API host.

## Database Setup

Start PostgreSQL:

```bash
docker compose up -d
```

Create the test database once:

```bash
docker exec hyrd-postgres createdb -U hyrd hyrd_test
```

Generate Prisma Client and apply checked-in development migrations:

```bash
npm run prisma:generate --workspace=@hyrd/api
npm exec --workspace=@hyrd/api -- prisma migrate deploy
```

Apply migrations to the test database:

```bash
npm exec --workspace=@hyrd/api -- dotenv -e .env.test -- prisma migrate deploy
```

Run these commands from the repository root. Use the API `prisma:migrate`
script when intentionally creating a new schema migration.

The API test runner refuses connections unless `NODE_ENV=test` and
`DATABASE_URL` points to a PostgreSQL database named `hyrd_test` on `localhost`,
`127.0.0.1`, or `::1`. Tests delete application records during cleanup, so never
point them at development or remote databases. Ensure inherited environment
variables do not override the intended test connection.

## Development

Start the API:

```bash
npm run dev:api
```

In a second terminal, start the frontend with `npm run dev --workspace=web`.
It normally runs at `http://localhost:5173` and calls the API using
`VITE_API_URL` from `apps/web/.env.local`.

The API runs at:

```text
http://localhost:3000
```

Health endpoint:

```text
GET http://localhost:3000/api/health
```

Interactive API documentation:

```text
http://localhost:3000/api/docs/
```

Raw OpenAPI document:

```text
http://localhost:3000/api/docs.json
```

API documentation is enabled by default outside production and disabled by
default when `NODE_ENV=production`. Set `ENABLE_API_DOCS=true` to expose
`/api/docs` and `/api/docs.json` explicitly, or `ENABLE_API_DOCS=false` to hide
them. When disabled, both routes return the normal API 404 response.

Readiness endpoint:

```text
GET http://localhost:3000/api/ready
```

`/api/health` is a lightweight liveness check and does not query PostgreSQL.
`/api/ready` checks whether the API can reach the database with a minimal Prisma
query. Use liveness to check whether the process is up, and readiness to decide
whether a deployment target should receive traffic.

## API Endpoints

| Method   | Endpoint                | Description             |
| -------- | ----------------------- | ----------------------- |
| `GET`    | `/api/health`           | Check API health        |
| `GET`    | `/api/applications`     | List applications       |
| `POST`   | `/api/applications`     | Create an application   |
| `GET`    | `/api/applications/:id` | Retrieve an application |
| `PATCH`  | `/api/applications/:id` | Update an application   |
| `DELETE` | `/api/applications/:id` | Delete an application   |

### Application Query Parameters

| Parameter   | Description                            | Default     |
| ----------- | -------------------------------------- | ----------- |
| `status`    | Filter by application status           | None        |
| `search`    | Search company or position             | None        |
| `sortBy`    | `createdAt`, `updatedAt`, `appliedAt`, `company`, or `followUpDate` | `createdAt` |
| `followUp`  | `due`, together with `today`, includes dated follow-ups on or before today | None |
| `today`     | Device-local `YYYY-MM-DD`, required only with `followUp=due` | None |
| `sortOrder` | `asc` or `desc`                        | `desc`      |
| `page`      | Requested page                         | `1`         |
| `limit`     | Results per page, maximum 100          | `20`        |

Example:

```http
GET /api/applications?status=interview&search=IBM&page=1&limit=10
```

## Follow-up planning

Create or edit an application to set an optional next action (up to 200 characters)
and follow-up calendar date. A date is needed to appear in the dashboard queue.
The queue includes due-today and overdue items across all application statuses,
oldest date first, with five per page. Use **Manage follow-up**, **Edit**, change
the date or **Clear follow-up**, then **Save changes**. Clearing removes both fields.
The fields are independent, so clearing only the date preserves an undated action.

Dates stay `YYYY-MM-DD` without timezone conversion. The device's local date defines
today, refreshed within 30 seconds while active and on focus/visibility changes.
No email or background reminders are sent. Exports include both fields when present.
API PATCH accepts null to clear a field and preserves omitted fields.

```http
GET /api/applications?followUp=due&today=2026-12-05&sortBy=followUpDate&sortOrder=asc&page=1&limit=5
```

Deployment requires migration `20261205000000_add_application_follow_ups` **before
the new API starts**. It adds nullable columns and an owner/date index without
removing existing records. Use the existing migration commands in setup for local
development/test databases. For hosted deployment, first confirm the intended
database, then use `prisma migrate deploy` with that environment's configuration.
Deploy the API before the frontend. This task migrated only local `hyrd_test`.
Do not run automated test suites against a hosted database.

## Saved job descriptions and deadlines

Create or edit an application to paste a job description (up to 20,000 Unicode
code points), an optional description source URL (HTTP/HTTPS, up to 2,000 code
points), and an independent application deadline. HYRD stores one current copy,
preserves whitespace, and renders it as text. It does not fetch or verify the source.
The timestamp records when the text was saved, not when the employer posted it.

Changing description or source replaces the snapshot and records a new server
capture time. Editing the application's Job URL or unrelated fields preserves the
snapshot's source/time. **Clear saved description**, then **Save changes**, removes
text, source, and capture time together. Clearing the deadline is independent.
Deadline dates use `YYYY-MM-DD` without implying a closing time or sending reminders.

API fields: `jobDescription`, `jobDescriptionSourceUrl`, `applicationDeadline`, and
read-only `jobDescriptionCapturedAt`. A source change must include description text.
Replacing text without a source clears the previous source. PATCH null clears a
field, while omission preserves it. Full descriptions appear in detail/export,
not list responses. Existing 100 KB request and 5 MiB export limits still apply.

Migration `20261205010000_add_job_description_snapshots` adds nullable columns and
a snapshot-consistency check. Apply migrations to the confirmed target database
**before the new API starts**, then deploy the frontend. This task applied the
migration only to local `hyrd_test`, not development or hosted databases.

## Account deletion

Settings lets a signed-in user permanently delete their account after entering
their current password and typing `DELETE`. Export applications first to retain a copy.
`DELETE /api/auth/account` accepts only `{ password, confirmation: "DELETE" }`.
The session selects the account. Origin, CSRF, and a five-attempts-per-IP-per-15-minutes
limit protect the request using the existing single-process rate limiter.
Wrong passwords return 403 without signing the user out. Successful deletion returns
204, removes the account's applications and all sessions through database cascades,
and clears authentication cookies and local application cache. It does not remove
downloaded files or backups. No database migration is needed.

## Application data export

In Settings, choose **Export applications (JSON)** to download all applications
owned by the signed-in account, including notes and dates. This is an application
data export, not a profile/authentication backup. An empty account downloads an empty array.
No import/restore flow is implemented yet. Store the file privately.

The authenticated `GET /api/applications/export` endpoint returns
`{ schemaVersion: 1, exportedAt, applications }` with private/no-store attachment
headers. It rejects query parameters. Beta limits are 1,000 records and 5 MiB of
UTF-8 JSON, with five requests per IP per 15 minutes. Over-limit exports return
413 and no partial document. Unauthenticated requests return 401 and throttled
requests return 429. Batches are read within one repeatable-read transaction.

## Available Commands

| Command                                       | Purpose                                  |
| --------------------------------------------- | ---------------------------------------- |
| `npm run dev:api`                             | Start the development API                |
| `npm run typecheck`                           | Check TypeScript                         |
| `npm test`                                    | Run automated tests                      |
| `npm run build`                               | Generate Prisma Client and build the API |
| `npm run db:check --workspace=@hyrd/api`      | Verify development database access       |
| `npm run prisma:studio --workspace=@hyrd/api` | Open Prisma Studio                       |

## Verification

After the database/environment setup, install the browser once:

```bash
npx playwright install chromium
```

Run all local quality checks sequentially:

```bash
npm run verify
```

This includes Prisma generation, TypeScript (including browser tests), frontend
lint, API/frontend tests, both builds, the isolated Chromium suite, dependency
auditing, and `git diff --check`. Moderate-or-higher dependency advisories fail
verification. The database must already be migrated and ports 3100/4173 must be free.
See [browser testing](docs/e2e-testing.md) for isolation and failure artifacts.

Individual checks remain available:

```bash
npm run typecheck
npm run lint --workspace=web
npm test
npm run build
npm run test:e2e
npm run audit
```

Tests use `hyrd_test`, not the development database.

## Continuous Integration

GitHub Actions runs on pushes and pull requests to `main`.

CI performs:

1. Dependency installation
2. PostgreSQL service startup
3. Database migration
4. Type checking
5. Automated tests
6. Production build

CI also runs a moderate-or-higher dependency audit and the local browser suite.
Browser tests run after API tests in the PostgreSQL job, with a dedicated Chromium
installation and failure artifacts retained for seven days.

A failing step causes the workflow to fail.

## Application Statuses

- Saved
- Applied
- Screening
- Interview
- Assessment
- Offer
- Rejected
- Withdrawn

## Current Limitations

- Settings display account information but do not support profile updates.
- Privacy and terms routes contain draft content.
- Search matches company and position, not location.
- Local stabilization changes still require deployment and authenticated staging verification.
- File uploads, email integration, and AI features are outside the current MVP.

## Planned Free Deployment

| Layer      | Provider                |
| ---------- | ----------------------- |
| Frontend   | Vercel Hobby            |
| API        | Render Free Web Service |
| PostgreSQL | Neon Free               |
| CI         | GitHub Actions          |

## License

This project is licensed under the MIT License.
