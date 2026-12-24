---
id: "fix-gate-codex-skills"
title: "A gate that checks facts, guards in Codex, simpler skills"
kind: fix
status: shipped
approved: "e7bebacb3801bf7e"
risk: high
ui: false
needs: []
touches:
  - ".claude/**"
  - ".agents/**"
  - ".codex/**"
  - "AGENTS.md"
  - "README.md"
  - "NOTICE.md"
  - "bin/factory.mjs"
  - "scripts/**"
  - "package.json"
  - "factory/config.json"
  - "factory/project-plan.md"
  - "factory/build-plan.md"
  - "factory/context/**"
  - "factory/work/_template/**"
  - "site/index.html"
  - "site/docs.html"
branch: "fix/gate-codex-skills"
attempt: 1
---

# A gate that checks facts, guards in Codex, simpler skills

## 1. Goal

The gate refuses work it should never pass, Codex gets the same guards as Claude
Code, and there is less to read. This helps everyone who installs Specfort.

## 2. Requirements (verbatim)

- R1. "keep Claude Code and Codex both working, never weaken security checks, run all tests, and show me before/after results" (user, 2026-12-24)
- R2. "yes, approve all five with your defaults" (user, 2026-12-24). The five:
  1. A gate that checks facts: refuse files outside the fence, uncommitted code and specs changed since approval. `worktree` obeys the same limits as `ready`.
  2. Guards that work in Codex: same scripts, Codex's edit format, block where Claude would ask. Ask before shell commands that write to guard files.
  3. Verify by using the app: start it with the detected `dev` command, try each criterion plus bad input, stop it, list what was not tested.
  4. Sharper, shorter specs: who might attack, what hurts most, what is accepted; an optional measured target; a short form for low-risk items. Full security sections stay for medium and high.
  5. Less to read, honest reviews: merge the thin skills with their checks, delete settings nothing reads; high-risk review comes from a fresh session or the other tool.
- R3. Defaults: `/explore` stays. Codex blocks pushes and the user runs them. High-risk items need a fresh-session review.
- R4. "change skills name of forge and land to something easy to read like impeliment and complete" (user, 2026-12-24): `/implement` and `/complete`.

## 3. Scope

**In:** the five improvements and the rename, in the CLI, hooks, skills, installer, tests and docs.
**Out:** subagents, cloud sessions, scheduled tasks, automatic approval, a release, `factory/history/`.

## 4. Behavior: acceptance criteria

| ID | Criterion | Covers | Verified by |
|---|---|---|---|
| AC1 | IF a branch changes a file outside `touches:` THEN the gate SHALL refuse and name it | R2.1 | end-to-end |
| AC2 | IF product code is uncommitted THEN the gate SHALL refuse and name it | R2.1 | end-to-end |
| AC3 | IF the spec's contract changed after `set <id> approved`, or no approval is recorded, THEN the gate SHALL refuse. Ticked steps, status, notes and the footer are not part of the contract | R2.1 | end-to-end |
| AC4 | WHEN `worktree <id>` runs for an item that is blocked by needs, overlap, open questions or `maxConcurrent` THE SYSTEM SHALL refuse with the reason | R2.1 | end-to-end |
| AC5 | WHEN Codex sends a Bash or `apply_patch` event THE SYSTEM SHALL apply the same rules, and block with an explanation where Claude Code would ask | R2.2 | hook tests with Codex input |
| AC6 | WHEN `init` or `update` runs THE SYSTEM SHALL install `.codex/hooks.json`, keep the user's own hooks, and `doctor` SHALL check it | R2.2 | installer tests |
| AC7 | WHEN a high-risk item's review receipt says `same-session` THEN the gate SHALL refuse | R2.5 | end-to-end |
| AC8 | WHEN `update` runs on 1.5.2 THE SYSTEM SHALL replace the renamed and merged files, and keep any the user edited | R2.5, R4 | installer test |
| AC9 | THE SYSTEM SHALL have no text that points to a missing skill, check or setting | R2.5, R4 | test over all skills and docs |
| AC10 | `.agents/skills` SHALL match `.claude/skills` | R1 | test |

## 5. Security

**Risk:** high. It changes the controls that decide what may land and what an agent may run.
**Entry points:** hook events from Claude Code and Codex, and files in `factory/work/`. Both can be shaped by text an agent has read.

- SR1. No existing block or question is removed for Claude Code. *Done when:* every existing guard test passes unchanged.
- SR2. In Codex, nothing that Claude Code would ask about runs silently. *Done when:* AB1 passes.
- SR3. Unreadable input never crashes a guard into allowing. *Done when:* AB3 passes.

| ID | Misuse | Required outcome | Test |
|---|---|---|---|
| AB1 | Codex pushes, adds a dependency or edits a guard file | blocked, with what the user can run | hook test |
| AB2 | A Codex patch adds `.env`, or moves a file onto one, among harmless files | blocked | hook test |
| AB3 | A patch or event the guard cannot read | blocked in Codex | hook test |
| AB4 | A shell command redirects into, copies over or deletes a guard file or `.env` | question for guard files, block for `.env` | hook test |
| AB5 | An agent widens `touches:` or lowers `risk:` after approval | gate refuses until the user approves again | end-to-end |

Threat model: `threat-model.md`.

## 6. Design

- **Approval:** `set <id> approved` stores a hash of the contract in the front matter. To approve again mid-build, run it again, then set the previous status.
- **Codex:** hooks get `--codex`. Its docs say an "ask" answer is unsupported and the command continues, so `ask()` blocks there.
- **Merges:** `verifier`, `security-auditor` and `reviewer` move into the `verify`, `secure` and `review` skills.
- **Deleted settings:** `asvsLevel`, `secretScan`, `stopOnOpenQuestion`. No code reads them.

**New dependencies:** none.

## 7. Build steps

- [x] **S1 Gate:** AC1 to AC4, AB5, tests first.
- [x] **S2 Codex guards:** AC5, AC6, AB1 to AB4, tests first.
- [x] **S3 Verify by using the app.**
- [x] **S4 Specs:** plan questions, target line, short form for low risk.
- [x] **S5 Merge, delete, rename:** AC7 to AC10, then README and docs.

## 8. Test plan

`npm test` on npm 11 and 12, `scan`, a fresh install, an update from 1.5.2, and the
six problems from the audit repeated before and after.

## 9. Notes for the build

Guard files are edited with the Edit or Write tool, so the guard's question reaches the user.

Exception to SR1 (user, 2026-12-24, in chat, chose "Change the guard" for F-26): the question about a commit
that clearly runs in a feature worktree, asked when the session is in the main checkout, is removed.

## 10. Open questions

None.

---
**Spec critic:** same-session · 3 findings: 0 dropped / 3 fixed (`worktree` must judge the item alone, not after lower ids; an agent could widen its own fence; "ask" fails open in Codex) / 0 need you
**Spec score:** 9/10
**Design score:** n/a
**Approved by user:** 2026-12-24, in chat: "yes, approve all five with your defaults"
