# Reauthenticated account deletion

Implement the next authorized M0B slice in the existing Express and React stack.
No new dependency, database migration, hosted write, or Git commit is required.

## Design

Settings offers permanent deletion with a current-password field and typed `DELETE`
confirmation. A native dialog provides keyboard focus management and Escape support.
Cancel clears sensitive fields. Pending submission prevents duplicate requests.

`DELETE /api/auth/account` accepts only password and confirmation. The authenticated
session supplies the owner. Existing Origin and CSRF checks remain active. Limit
attempts to five per IP per 15 minutes. Wrong passwords return 403 and preserve the
session. Delete the user only if its stored password hash still matches the verified
hash. Existing database cascades remove applications and all sessions atomically.
Clear session and CSRF cookies after success, then clear local auth and application
cache without making a second logout request.

Database cascade is preferable to separate application/session deletes because a
single statement cannot leave a partly deleted account. Soft deletion is out of
scope because it would retain data and require a separate retention policy.
Deletion covers active database records, not previously downloaded files or backups.

## Steps and acceptance

1. Add API regression cases and observe the missing endpoint fail. Cover successful
   cascade, other-user isolation, wrong password, strict confirmation/body validation,
   CSRF and Origin rejection, expired sessions, and rate limits.
2. Implement schema, repository, service, controller, and route. Keep owner selection
   server-side and preserve existing security middleware.
3. Add a local real-browser deletion journey and observe Settings lack the action.
   Implement dialog, credentialed request, and local auth cleanup. Verify cancel,
   keyboard focus, wrong password, duplicate prevention, and successful redirect.
4. Run `npm run verify` sequentially, review the diff/security boundaries, and record
   results and the relevant learning milestone. User stages and commits manually.

## Review focus

No client-selected deletion target. No plaintext password logging. No logout request
after deletion. All sessions revoked. Foreign account data preserved. Network failure
must not promise that deletion did not happen. Browser tests use only local accounts.

## Execution evidence

Implemented all four steps in the existing workspace, initially clean on `dev`.
API red: missing route returned 404 instead of 204. Browser red: Settings had no
Delete account button. Both passed after implementation. Final `npm run verify`
exited 0 with 114 API, 65 frontend, and four browser tests, types/lint/builds,
zero dependency vulnerabilities, and diff checks. Independent review found no issues.
User handles staging, commits, PR, and deployment. No hosted deletion was performed.
