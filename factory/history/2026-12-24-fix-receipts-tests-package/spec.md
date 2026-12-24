---
id: "fix-receipts-tests-package"
title: "Receipts, self-test isolation and npm package contents"
kind: fix
status: shipped
risk: medium
ui: false
needs: []
touches:
  - "scripts/factory.mjs"
  - "scripts/test/factory.test.mjs"
  - "package.json"
branch: "fix/receipts-tests-package"
attempt: 1
---

# Receipts, self-test isolation and npm package contents

## 1. Goal

Make the gate accept receipts written the way the template says, make the
self-tests pass whatever a project contains, and stop publishing this repo's own
work notes. This helps everyone who installs Specfort.

## 2. Requirements (verbatim)

- R1. "receipts in the template format read as stale, the e2e test copies real work items, and npm publishes factory/history" (source: proposed in chat, accepted by the user with "yes, write the spec for those three fixes", 2026-12-24)

### Reproduced on main (5a2ed41, version 1.5.0)

| # | Problem | Cause | Evidence |
|---|---|---|---|
| 1 | A receipt in the template's format is always stale | `parseReceipts` (scripts/factory.mjs:453) uses `$` with the `m` flag, so it stops after the first line; the template puts `Fingerprint:` on the second | gate printed `stale: null` for three valid receipts |
| 2a | Self-tests fail while this repo has an active item | the end-to-end test copies all of `factory/` (factory.test.mjs:260, same pattern at :323) | 82/83 with an active item, 83/83 without |
| 2b | `specfort doctor` reports a failed self-test in a user's project once they write their own build plan | same copy: the test expects this repo's plan (Auth, Profile, Projects) | fresh install 80/80; with a two-feature plan of its own, 79 pass and 1 fails |
| 3 | The npm package would contain `factory/history/`, active work items and `factory/board.md` | `files` lists all of `factory/` | `npm pack --dry-run` lists 9 such files; 1.5.0 on npm was released before the history notes existed |

## 3. Scope

**In:** the receipt parser, the two test fixtures, new regression tests, the
`files` list in `package.json`.
**Out:** the receipt format and template; the gate's rules; what `init` and
`update` install; the version bump, tag and npm release, which are separate steps
the user runs.

## 4. Behavior: acceptance criteria

| ID | Criterion | Covers | Verified by |
|---|---|---|---|
| AC1 | WHEN a receipt has `Fingerprint:` on any line of its own section THE SYSTEM SHALL read it, including the exact layout in `_template/review.md` | R1 | unit |
| AC2 | WHEN a gate has several receipts THE SYSTEM SHALL use the last one, as today | R1 | unit |
| AC3 | WHEN receipts use the older layout with the fingerprint first THE SYSTEM SHALL still read them | R1 | unit, existing end-to-end test |
| AC4 | WHILE a project has its own build plan, config, active items or history THE SYSTEM SHALL pass every self-test | R1 | tests run in a project with all four |
| AC5 | WHEN the package is packed THE SYSTEM SHALL leave out `factory/history/`, `factory/board.md` and every work item except `_template` | R1 | test on `npm pack --dry-run --json` |
| AC6 | THE SYSTEM SHALL still pack every file that `init` and `update` need | R1 | install from the packed file in an empty project, then `doctor` |

No user-facing screens, so there is no UI state table. Errors keep their current text.

## 5. Security

**Risk:** medium. The S1 triage has no "yes", but the parser decides whether
unreviewed code may land, so it is raised by one level.

**Entry point:** `review.md`, read by the local CLI and written by the session
or the user. **Authorization:** n/a, a local tool with no accounts.

- SR1. A receipt's fingerprint is read only from its own section, never from a
  neighbouring one. *Done when:* AB1 and AB2 pass.
- SR2. A receipt with no fingerprint, or an old one, never passes. *Done when:* AB3 passes.
- SR3. No private work notes in the package. *Done when:* AC5 passes.

| ID | Misuse | Required outcome | Test |
|---|---|---|---|
| AB1 | `verify` has a heading and no body, and `secure` follows directly with a valid fingerprint | `verify` has no fingerprint, `secure` is still read, the gate refuses | unit |
| AB2 | A `fail` receipt is followed by a passing receipt for another gate | the first stays `fail` | unit |
| AB3 | A receipt without a fingerprint, or with an outdated one | the gate refuses | unit, end-to-end |
| AB4 | A valid receipt sits inside an HTML comment | ignored, as today | unit |

Threat model: `threat-model.md`.

## 6. Design

**Parser:** split the text at `## ` headings, then read each section by itself.
Only changing `$` to the end of the text would fix AC1 but fail AB1, because a
heading with an empty body would swallow the next receipt. Export
`parseReceipts` so it can be tested directly.

**Test fixtures:** one helper builds the temporary project: it copies `scripts`,
`.claude` and only `factory/work/_template`, then writes its own build plan and
config. Both end-to-end tests use it. Nothing is read from the surrounding
project's plans, items or history.

**Package:** keep `factory/` in `files` and exclude `factory/board.md`,
`factory/history` and `factory/work/*`, then add `factory/work/_template` back.
Tried in a copy with `npm pack`: only `_template` stays under `factory/work/`.
The test is skipped in users' projects, like the installer tests, because their
`package.json` is not ours.

**New dependencies:** none.

## 7. Build steps

- [x] **S1 Tests first:** AC1 to AC3 and AB1 to AB4 for the parser. *Done when:* AC1 fails on the current code for the reason above.
- [x] **S2 Parser:** read section by section. *Done when:* the S1 tests and the existing tests pass.
- [x] **S3 Fixtures:** the shared helper. *Done when:* AC4 holds here and in a project with its own plan, active item and history.
- [x] **S4 Package:** the `files` list and its test. *Done when:* AC5 and AC6 hold.

## 8. Test plan

- `npm test`, `node scripts/factory.mjs scan`, `npm pack --dry-run`.
- Try it: install the packed file in an empty project, write a build plan, run `specfort doctor`: every self-test passes.

## 9. Notes for the build

- `scripts/factory.mjs` and `scripts/test` are refreshed by `specfort update`, so
  existing users get fixes 1 and 2 by updating.
- While this item is active, the old end-to-end test fails because of 2a. S3 fixes that.

## 10. Open questions

None.

---
**Spec critic:** same-session · 2 findings: 0 dropped / 2 fixed (the one-character parser fix fails AB1; 2b added after testing `doctor` in a user project) / 0 need you
**Spec score:** 9/10
**Design score:** n/a
**Approved by user:** 2026-12-24, in chat: "yes go ahead"
