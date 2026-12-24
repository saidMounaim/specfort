---
id: "fix-npm12-package-test"
title: "Package test works on npm 11 and 12"
kind: fix
status: shipped
risk: low
ui: false
needs: []
touches:
  - "scripts/test/factory.test.mjs"
branch: "fix/npm12-package-test"
attempt: 1
---

# Package test works on npm 11 and 12

## 1. Goal

Unblock the npm release: the self-tests must pass with the npm version the
publish workflow installs.

## 2. Requirements

- R1. The v1.5.1 publish run failed at "Tests" (GitHub Actions run 51604356825, 2026-12-24). Nothing was published.

**Cause:** `npm pack --json` prints a list in npm 11 and an object keyed by
package name in npm 12. The package test reads `[0]`, and the workflow installs
`npm@latest` (12.2.3). Reproduced locally with 12.2.3: `Cannot read properties of
undefined (reading 'files')`. With 11.6.2 the test passes.

## 3. Scope

**In:** the line in the package test that reads the output.
**Out:** the package contents, the workflow, and the release itself.

## 4. Acceptance criteria

| ID | Criterion | Covers | Verified by |
|---|---|---|---|
| AC1 | WHEN the self-tests run with npm 11 or npm 12 THE SYSTEM SHALL pass | R1 | `npm test` with 11.6.2 and 12.2.3 |
| AC2 | IF `factory/history` is packed THEN THE SYSTEM SHALL fail the test | R1 | remove the exclusion in a copy |

## 5. Security

**Risk:** low. Test code only; no input, access or data changes. SR1: the test
that keeps work notes out of npm still works (AC2).

## 6. Design

`Object.values(parsed)[0]` reads both a list and an object. No new dependency.

## 7. Build steps

- [x] **S1 Test:** read both shapes. *Done when:* AC1 and AC2 hold.

## 8. Open questions

None.

---
**Spec score:** 9/10
**Design score:** n/a
**Approved by user:** 2026-12-24, in chat: "yes go ahead"
