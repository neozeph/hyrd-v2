# M1.2: job-description snapshots and application deadlines

## Design

Implement the next authorized roadmap slice in the existing application CRUD.
Optional jobDescription stores up to 20,000 characters of pasted plain text,
preserving whitespace/line breaks. A snapshot has a server-recorded capturedAt
instant and an optional separate HTTP/HTTPS source URL (maximum 2,000 characters).
Never fetch or parse the source URL. It is a user-supplied reference, not verified provenance.

Replacing description or source replaces the current snapshot and refreshes its
capture time. Changing unrelated fields or the application's job URL preserves
snapshot metadata. Source changes must include description in the same request.
Clearing description clears source and capturedAt. Keep only one current snapshot,
not a history. Reject client-supplied capturedAt and invalid/blank/oversized text.

Optional applicationDeadline is a date-only YYYY-MM-DD, independent of follow-ups.
Do not infer a closing time or send reminders. Deadline clearing uses null, omission
preserves it. All fields remain owner-scoped and appear in JSON export/detail.
Omit the long description from list queries/responses so dashboard loads stay small.

Use existing text inputs/textarea, escaping, date helpers, Prisma, and security
middleware. No new dependency, scraping, rich-text renderer, AI call, or hosted write.
The existing 100 KB request body and 5 MiB export caps remain unchanged.

## Steps and acceptance

1. Add schema/API regression tests, observe missing-field failures. Cover text
   bounds, real dates, source URL schemes/length, read-only capture time, owner
   isolation, preserving/clearing, source independence, list omission, and export.
2. Add nullable columns plus a snapshot-consistency check. Apply only to guarded
   local hyrd_test and regenerate Prisma. Update schemas, types, repository, mapper.
3. Add browser regression for create, literal HTML-looking text, detail metadata,
   independent job URL edit, replace/refresh/clear, date-only deadline, and export.
   Observe absent UI, then implement using the existing drawer.
4. Run sequential full verification and read-only review. Fix findings with
   regression evidence, update relevant docs/lessons, and leave commits to the user.

## Research and trade-offs

- [OWASP XSS prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html):
  render untrusted content as text, avoiding HTML interpretation. React text rendering
  meets this need without a sanitizer/rich-text library.
- [Prisma native database types](https://www.prisma.io/docs/orm/reference/prisma-schema-reference):
  preserve the existing PostgreSQL DATE mapping for calendar-only deadlines.
- Separate source metadata preserves what the user associated with the snapshot,
  even if the application's current job URL changes later. No claim of external verification.

## Deployment

Migration must precede the new API, then web. Existing records keep null fields.
No migration against development hyrd or hosted databases is authorized by local testing.
Account recovery and unresolved privacy/retention facts remain separate release work.

## Execution evidence

All four steps implemented. Schema/API tests observed missing fields before changes.
Frontend parser tests observed omitted fields and accepted malformed metadata. Browser
regression observed absent UI, then a prefilled textarea label failure, before passing
with an explicit label/id. Text, source, and timestamp clear atomically; list queries
omit long text. Code-point bounds verified through real HTTP/database emoji cases.

Final `npm run verify` exited 0: 130 API tests, 80 frontend tests, seven browser journeys,
type/lint/build checks, zero audit vulnerabilities, and diff checks. Independent review
has no remaining findings. Only guarded local hyrd_test was migrated. No files staged
or committed, no hosted/development migration or deployment performed.
