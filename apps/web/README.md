# HYRD frontend

React/Vite application using TypeScript, Tailwind CSS, React Router, and
TanStack Query. Includes public landing/legal pages, registration/login,
protected dashboard/application views, and a read-only settings page.

## Local setup

Follow the [repository setup](../../README.md) first. From the repository root:

```powershell
Copy-Item apps/web/.env.example apps/web/.env.local
npm run dev --workspace=web
```

Copy only when `.env.local` does not already exist. The development frontend
normally runs at `http://localhost:5173`; the example API base URL is
`http://localhost:3000`. Start the API separately with `npm run dev:api`.

`VITE_API_URL` is public build-time configuration, not a place for secrets.
Frontend requests include cookies; unsafe requests obtain a CSRF token through
the shared API client. Do not store session tokens in browser storage.

## Verification

Run from the repository root:

```powershell
npm run typecheck --workspace=web
npm run lint --workspace=web
npm run test --workspace=web
npm run build --workspace=web
```

Frontend tests simulate API responses. They do not replace testing real browser
requests, cookies, database persistence, or deployed routing.

## Staging

`vercel.json` proxies `/api/*` to the staging API before the SPA fallback.
For that topology, set `VITE_API_URL` to the frontend origin at build time.
See [deployment architecture](../../docs/deployment-architecture.md) and
[verification checkpoints](../../docs/verification-checkpoints.md).
