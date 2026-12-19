# Coding Standards

<!-- factory:onboarding-required -->
Stack-neutral rules. `/onboard` writes the framework-specific ones into the
"This project" section below, from what is actually installed
(`factory/stack.json → dependencies`) and the patterns found in the code.
Security rules live in `security-standards.md` and always win.

## General

- Strict typing where the language offers it (TypeScript `strict`, mypy/pyright,
  PHPStan, nullable refs, Dart sound null safety). No escape hatches (`any`,
  `# type: ignore`, `!!`) without a comment saying why.
- Small modules with one job. Name things after the domain, not the pattern.
- Follow existing patterns in the repo before introducing a new one.
- No dead code, commented-out code, or TODOs without a build-plan or findings reference.
- Errors are handled where they can be acted on; never swallowed silently.

## Server / API

- At every entry point: validate input → authenticate/authorize → act, in that order.
- Return explicit response shapes (DTOs/serializers/resources), never raw DB rows.
- Every schema change is a migration. Migrations are a hot file (one at a time).
- Multi-step writes use transactions. Index foreign keys and hot `where` columns.

## Client (web, mobile, desktop)

- Every data view handles loading, empty, error, denied and success.
- UI uses design tokens and inventory components only (see `design-system.md`).
- Accessible by keyboard / screen reader; visible focus; color is never the only signal.

## Tests

- Logic (validators, parsers, money, permissions) gets unit tests.
- Every **abuse case** in a spec gets an automated test (unauthenticated → 401,
  other user's resource → 404/403, invalid input → 400 with no side effect).
- Tests never contain real secrets or personal data.

## Git

- Conventional commits (`feat:`, `fix:`, `sec:`, `chore:`…), one work item per branch.

## This project

<!-- /onboard fills this from the installed dependencies and the code:
     framework and version, folders, state management, data access, test
     runner, formatter/linter, conventions. Update it when the stack changes. -->
