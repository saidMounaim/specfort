---
id: "fix-remove-unused"
title: "Stop installing the self-tests, remove two unread settings"
kind: fix
status: shipped
approved: "25643aa8bbf68e4f"
risk: low
ui: false
needs: []
touches:
  - "bin/factory.mjs"
  - "scripts/factory.mjs"
  - "scripts/test/factory.test.mjs"
  - "package.json"
  - "AGENTS.md"
  - "factory/config.json"
  - ".github/workflows/factory.yml"
  - ".github/workflows/test.yml"
  - ".claude/skills/onboard/SKILL.md"
  - ".agents/skills/onboard/SKILL.md"
  - ".agents/.specfort-skills.json"
  - "site/docs.html"
branch: "fix/remove-unused"
attempt: 1
---

# Stop installing the self-tests, remove two unread settings

## 1. Goal

People who install Specfort get only what they use, and `doctor` answers fast.
Two settings that do nothing disappear.
**Target:** `doctor` finishes in under 5 seconds (the self-tests alone take about 42 s here).

## 2. Requirements (verbatim)

- R1. "please could you check how i can optimize all and remove unsed?" (user, 2026-12-24)
- R2. "yes go ahead" (user, 2026-12-24), to a spec for these two changes:
  1. Stop installing the self-tests in users' projects. The tests stay in this repo and still run before each publish. Users' `doctor` does a quick check that the guards start and block. The starter CI keeps its secret scan and dependency review.
  2. Remove the `fixBranchPrefix` and `schemaVersion` settings. No code reads them.

## 3. Scope

**In:** the package, `init`, `update`, `doctor`, the starter and generated CI, `/onboard`, docs.
**Out:** changing any guard rule, making the self-tests faster, a release or version bump.

## 4. Behavior: acceptance criteria

| ID | Criterion | Covers | Verified by |
|---|---|---|---|
| AC1 | WHEN the package is packed or `init` runs THE SYSTEM SHALL include no file from `scripts/test/` | R2.1 | package and installer tests |
| AC2 | WHEN `update` runs on an older install and no workflow mentions `scripts/test/factory.test.mjs` THE SYSTEM SHALL remove the installed test file, if it was never edited | R2.1 | installer test |
| AC3 | IF a file in `.github/workflows/` still mentions that test file THEN `update` SHALL keep the test, leave the workflow unchanged and say which step to delete; the next `update` after that removes the test | R2.1 | installer test, two updates in a row |
| AC4 | WHEN `doctor` runs THE SYSTEM SHALL start each of the three guards with a sample event and show ✓ only if each blocks what it must and the shell guard allows `git status` | R2.1 | installer test |
| AC5 | IF a guard is missing, crashes, or lets its sample through THEN `doctor` SHALL show ✗ with its name and exit 1 | R2.1 | installer test |
| AC6 | The starter workflow and the output of `ci` SHALL keep the secret scan and dependency review, and have no self-test step | R2.1 | test |
| AC7 | WHEN a pull request or push to `main` happens in this repo THE SYSTEM SHALL run `npm test`; `publish.yml` stays unchanged | R2.1 | read the workflow, first run after push |
| AC8 | WHEN `update` runs THE SYSTEM SHALL drop `schemaVersion` and `git.fixBranchPrefix` from the config and keep every other value | R2.2 | installer test |
| AC9 | THE SYSTEM SHALL have no installed skill, instruction or docs page that tells users to run the self-tests or set either setting, including the matching line in an `AGENTS.md` the user has edited | R2 | docs test, installer test |

## 5. Security

**Risk:** low. S1: every answer is "no". It adds no entry point and changes no guard rule.
It touches the installer and CI, so these still apply:

- SR1. `update` deletes only the test file Specfort installed and the user never edited. *Done when:* AB1 passes.
- SR2. `doctor` only passes sample text to the guards; it never runs the sample commands. *Done when:* AC4's test passes and the code has no other call.
- SR3. `test.yml` has read-only permissions and uses no secrets. *Done when:* the file says `contents: read`.

| ID | Misuse | Required outcome | Test |
|---|---|---|---|
| AB1 | The user edited the test file, or has their own files in `scripts/test/` | all of them are kept | installer test |
| AB2 | A guard is replaced by a file that always allows, or by one that always blocks | `doctor` shows ✗ | installer test |

Threat model: not required (low risk).

## 6. Design

- **Package:** `files` lists `scripts/factory.mjs` instead of `scripts/`. `scripts/test` moves from `MANAGED` to `RETIRED`.
- **Kept test file (AC3):** its old hash stays in the manifest. Without it, a later `update` could not tell that the file is ours.
- **`doctor` samples:** a force-push for `guard-bash`, reading `.env` for `guard-files`, any subagent for `guard-agents`: each must exit 2. `git status` must exit 0, which catches a shell guard that blocks everything.
- **CI here:** the starter workflow is also this repo's own CI, so removing its test step would stop tests on pull requests. A new `test.yml`, which is not packed, runs them.
- **`AGENTS.md`:** the self-test command becomes `npx specfort doctor`. `update` replaces that exact phrase even in an edited section, because `/onboard` edits that section in every project.
- **`/onboard`:** step 10 becomes `npx specfort doctor`; step 8 no longer promises factory tests.

**New dependencies:** none.

## 7. Build steps

- [x] **S1 Settings:** remove both, from the config, docs and test fixture. *Done when:* AC8 passes.
- [x] **S2 `doctor`:** the guard check replaces the self-tests. *Done when:* AC4, AC5, AB2 and SR2 pass.
- [x] **S3 Package and `update`:** *Done when:* AC1 to AC3, AB1 and SR1 pass.
- [x] **S4 CI, `/onboard`, `AGENTS.md`, docs:** then run `sync`. *Done when:* AC6, AC7, AC9 and SR3 hold.

## 8. Test plan

`npm test` and `scan`. Then by hand: a fresh install, a real update from the published
1.5.2 with and without the old CI step, and the time `doctor` takes in each.

## 9. Notes for the build

- The self-tests that skip when `bin/` is missing can lose that skip: they now run only in this repo.
- One installer test deletes `scripts/test` to keep `doctor` fast. That line goes.
- `bin/factory.mjs`, the workflows, `AGENTS.md` and the config: edit with the Edit or Write tool, so any guard question reaches the user.

## 10. Open questions

None.

---
**Spec critic:** same-session · 4 findings: 0 dropped / 4 fixed (old CI would break when the test file disappears; a kept test file would never be removed later; this repo would lose tests on pull requests; edited `AGENTS.md` files would keep a dead command) / 0 need you
**Spec score:** 9/10
**Design score:** n/a
**Approved by user:** 2026-12-24, in chat: "yes"
