# HYRD feature workflow

Use this for a feature, bug fix, or maintenance task. Follow [AGENTS.md](../AGENTS.md).
This adapts the reference project's plan, test, verify, and review process to
HYRD's Express API and React frontend. It requires no particular agent plugin.

## 1. Assess and define the outcome

Inspect Git state, relevant code, tests, and documentation. Preserve unrelated work.
State the user-visible problem, affected areas, and a concrete acceptance example.
Separate required work from recommendations and postponed improvements.
For a bug, reproduce it and trace the cause before proposing a fix.

Example: changing an application to `interview` must update its card and dashboard
counts without a page reload, and must not affect another user's records.

## 2. Choose and plan the smallest change

Explain the approach and important trade-offs. Ask about decisions that change
product behavior, security, cost, or scope. Do not reopen choices already authorized.
List affected files, ordered steps, and acceptance checks. Keep a small fix brief.
Use a separate plan for a substantial change rather than growing this workflow.

Remove unnecessary abstractions and dependencies from the plan. Preserve existing
UI states, accessibility, validation, and security protections.

When handing work to a coding agent, include the objective, existing context,
requirements, constraints, affected areas, testing requirements, and acceptance criteria.

## 3. Test and implement incrementally

For a meaningful behavior change:

1. Add the smallest test that detects the missing or broken behavior.
2. Run it and verify that it fails for the intended reason.
3. Implement the smallest fix.
4. Rerun it and the relevant surrounding tests.

Use Vitest for API logic and frontend behavior, Supertest for API requests, and
the dedicated local PostgreSQL database for integration tests. Never bypass the
test database guard. Use fictional records and independently derived expectations.
Do not copy real sessions or user data into fixtures.

For documentation or configuration changes, verify the relevant facts and executable
commands. Do not add tests that merely duplicate wording or implementation details.

## 4. Verify the user journey

Use [e2e-testing.md](e2e-testing.md) to select browser checks from acceptance criteria.
Distinguish simulated frontend responses, real local API/database checks, and staging
checks. State which environment and boundaries were actually exercised.
If browser verification is unavailable, record it as pending rather than treating
unit or integration tests as a substitute.

For cross-cutting application changes, run the root checks in [AGENTS.md](../AGENTS.md).
`npm run verify` is the sequential entry point after local environment, database,
and Chromium setup. It includes the real local browser suite and dependency audit.
Do not run database integration and browser suites in parallel.
For a narrower change, run the relevant checks and explain any material gaps.
Check TypeScript and builds when changed code or configuration can affect them.

## 5. Review and deliver

Review the diff for scope, correctness, unnecessary complexity, regressions, and
test quality. Review security when touching authentication, ownership, validation,
cookies, CSRF, commands, database access, or dependencies. Verify review findings
against the code before applying them. Do not expand work into unrelated fixes.

Record results and limitations. Update relevant documentation only when required
by the change. Add the meaningful lesson to [lessons-learned.md](lessons-learned.md).
Do not commit, merge, or deploy unless authorized. Never add co-author trailers.

## 6. Teach and report

Explain the important decision and its consequence. Ask a practical understanding
question before a concise ending report:

- **Changed:** what was delivered and why.
- **Verified:** checks actually run and their results.
- **Next or blocked:** the most useful next action or a specific remaining blocker.

Keep the most important status at the end. Do not repeat the entire implementation.
