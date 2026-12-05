# M1.1: follow-up planning

## Scope and decisions

Implement the next authorized roadmap feature using existing CRUD, owner scoping,
TanStack Query, and PostgreSQL. Add optional independent nextAction (1–200 trimmed
characters) and followUpDate (valid YYYY-MM-DD, years 0001–9999). Updating either to
null clears it. Missing fields preserve old values. Neither is required for old records.

Use PostgreSQL DATE, not an instant. The browser supplies its local calendar day
to a paginated owner-scoped due filter. Today is included, yesterday is overdue,
future dates and null dates are excluded. Include all statuses until explicitly
rescheduled or cleared. No automatic status changes, email, cron, or paid dependencies.
The UI describes the device-date rule. It must refresh the date after midnight/focus.

Approaches: a date-based in-app queue meets the task without delivery infrastructure.
Email reminders require delivery/abuse evaluation and are deferred. Timestamp-based
reminders introduce unnecessary time-of-day and timezone choices for this slice.

## Ordered work

1. Add API schema and integration regressions. Observe failures for missing fields
   and filter support. Cover real calendar validity, leap years, bounds, independent
   fields, clear/preserve semantics, ownership, pagination/order, and export round trip.
2. Add an additive nullable-column migration with an owner/date index. Apply only to
   guarded local hyrd_test, generate Prisma, implement mappings/filter/persistence.
3. Add frontend regressions for local-day boundaries and a browser journey that creates,
   views due/overdue, reschedules, refreshes, and clears a follow-up. Observe missing UI.
4. Extend existing drawer and dashboard with bounded input, date input, detail display,
   paginated due queue, loading/empty/error/retry, and session-expiry handling. Existing
   list invalidation must refresh the queue. Include new fields in JSON export.
5. Run sequential root verification and independent review. Update relevant API docs,
   migration instructions, roadmap, lessons, and evidence. No hosted migration or Git commit.

## Acceptance and review focus

An existing application can gain a next action and follow-up date, appear in due queue,
be rescheduled out of it without reload, retain its date after refresh, and be cleared.
A foreign account cannot read or update that follow-up. Due queries must include the
full matching dataset before pagination, not filter a single fetched page. Date-only
serialization must not shift with timezone. SQL migration retains existing rows.

## Research

- [Teal tracker guidance](https://help.tealhq.com/en/articles/9530119-job-tracker-guidance)
  identifies follow-up dates as a tracker task. It does not establish an appropriate
  follow-up cadence for every employer, so HYRD does not prescribe one.
- [PostgreSQL 17 date/time types](https://www.postgresql.org/docs/17/datatype-datetime.html)
  supports storing calendar dates without timezone-dependent timestamps.

Owner privacy contact, backup retention, account recovery, and independent deployment
verification remain separate pending release work. This feature does not complete M0.

## Execution evidence and rulings

- Implemented all five ordered steps. API regressions observed missing fields, and
  browser regression observed missing queue before implementation.
- Ruling: use the device's local calendar date, refresh within 30 seconds/focus,
  and explicitly include all statuses. This avoids silently hiding an intentional
  follow-up when an application status changes. No employer follow-up cadence is prescribed.
- Pagination regression reproduced disappearing controls. Reused TanStack previous
  data with disabled pending actions and guarded page adjustment after an emptied page.
- Review findings on OpenAPI placement and focus restoration were reproduced or
  inspected, fixed, and re-reviewed. A saved-view wait corrected browser test timing.
- Final `npm run verify` passed: 124 API, 69 frontend, six browser tests, type/lint/build,
  dependency audit with zero vulnerabilities, and diff checks.
- Local hyrd_test migration applied. No hosted/development migration, staging write,
  dependency change, Git staging, or commit. See verification-checkpoints.md for handoff.
