---
id: "fix-guard-long-commands"
title: "Limit very long commands in guard-bash"
kind: fix
status: shipped
approved: "c264e62f783570dd"
risk: high
ui: false
needs: []
touches:
  - ".claude/hooks/guard-bash.mjs"
  - ".claude/hooks/lib.mjs"
  - "scripts/test/factory.test.mjs"
branch: "fix/guard-long-commands"
attempt: 1
---

# Limit very long commands in guard-bash

## 1. Goal

A crafted long command can keep the shell guard busy for many seconds, and a guard that
runs past its hook time limit may not block. After this fix the guard always answers fast.
**Target:** every command in the table below is answered in under 1 s on this machine.

## 2. Requirements (verbatim)

- R1. "limit very long commands in guard-bash" (user, 2026-12-24)

Measured on 2026-12-24, on `main` at 56e1298:

| Command | 32,000 characters | 64,000 | 200,000 |
|---|---|---|---|
| 19 `cd`s, then `rm` with paths of about 4,000 letters (old finding F-31) | 3.5 s | 7.3 s | 20.5 s |
| The same, each path ending in `*` | 6.9 s | 9.5 s | 8.9 s |
| "mvn" repeated (old finding F-10) | 0.2 s | 0.5 s | 4.6 s |
| A normal heredoc | 0.04 s | 0.04 s | 0.07 s |

So a limit alone is not enough: the long paths are slow at sizes that real commands reach.
The longest of 925 real commands in this project's sessions has 32,293 characters.

## 3. Scope

**In:** a length limit in `guard-bash`, and a faster check for guard files in shell paths.
**Out:** new rules for what is allowed, the other open findings about rare shell forms,
`guard-files` and large patches sent to the edit tool, a release.

## 4. Behavior: acceptance criteria

| ID | Criterion | Covers | Verified by |
|---|---|---|---|
| AC1 | IF a command has more than 65,536 characters THEN THE SYSTEM SHALL block it before any other check, in Claude Code and Codex | R1 | hook test |
| AC2 | The message SHALL give the limit and the way out (write the content with the edit tool, or split the command), and SHALL NOT repeat the command | R1 | hook test |
| AC3 | WHEN a command has 65,536 characters or fewer THE SYSTEM SHALL check it with all existing rules | R1 | hook test at exactly 65,536 and 65,537 |
| AC4 | WHEN a command within the limit holds many long paths after many `cd`s, with or without `*`, THE SYSTEM SHALL answer in under 2 s in the test, and under 1 s here | R1 | hook test, measured |

## 5. Security

**Risk:** high. S1 group A: path handling and regular expressions, in the control that
decides which shell commands run.

### 5.1 Assets and data classification

| Asset | Class | Where |
|---|---|---|
| Guard files, `.env`, the default branch | internal / secret | the user's project |

### 5.2 Trust boundaries and entry points

| Entry point | Caller | AuthN | Input schema |
|---|---|---|---|
| Bash hook event on stdin | Claude Code or Codex, with a command written by the agent | none, local process | `tool_input.command`: text or a list of text, now at most 65,536 characters |

### 5.3 Authorization matrix

| Command | Claude Code | Codex |
|---|---|---|
| Over the limit | block | block |
| Within the limit | as before | as before |

### 5.4 Security requirements

- SR1. No command gets a weaker answer than before (block > ask > allow). *Done when:* all existing guard tests pass, except that the three over-limit "ask" cases become "block", and old and new guard are compared on a varied command list.
- SR2. The faster path check gives the same answer as the old one. *Done when:* a test compares it with the simple version, ending by ending, on many generated paths.
- SR3. The guard stays fast near the limit. *Done when:* AC4 passes, and the existing speed cases also run just under the limit, so that the limit does not hide them.
- n/a: S2, S3, S5 to S7: no accounts, uploads or web output.

### 5.5 Abuse cases

| ID | Misuse | Required outcome | Test |
|---|---|---|---|
| AB1 | A force-push or `.env` read is padded past the limit | block | hook test |
| AB2 | The command comes as a list of words that is over the limit only when joined | block | hook test |
| AB3 | 19 `cd`s, then long paths, the last one a guard file, just under the limit | ask in Claude Code, block in Codex, in under 2 s | hook test |

### 5.6 Threat model

See `threat-model.md`.

## 6. Design

- **Limit:** in `guard-bash`, right after the command is read. 65,536 characters is twice the longest real command seen here, and the slowest known command of that size takes about 0.5 s.
- **Block, not ask:** nobody can judge 65,000 characters in a prompt. Asking would also be weaker than today, where a padded force-push is blocked.
- **Path check:** `isGuardrailInShell` cuts a path at every `/` and tests each ending. One pattern that may start at any `/` finds the same thing in one pass. It is built from `GUARDRAIL`, so there is still one list of guard files.
- **Tried in a scratch copy:** 32,000 characters of long paths went from 3.5 s to 0.07 s, and with `*` from 6.9 s to 0.17 s. 1.2 million generated comparisons, 499,990 of them guard files, gave no different answer.

**New dependencies:** none.

## 7. Build steps

- [x] **S1 Tests first:** AC1 to AC4, AB1 to AB3, SR2, and the speed cases moved to just under the limit. *Done when:* the new limit and long-path tests fail on the current guard.
- [x] **S2 Path check:** *Done when:* AC4, AB3 and SR2 pass.
- [x] **S3 Limit:** *Done when:* AC1 to AC3, AB1, AB2 and SR1 pass.

## 8. Test plan

`npm test` and `scan`. Then by hand: the table in §2 again, and the old and new guard on the same command list, in both tools' formats.

## 9. Notes for the build

- Both hook files are guard files: use the Edit tool, so the guard's question reaches the user.
- High risk: the review comes from a fresh session or the other tool.

## 10. Open questions

None.

---
**Spec critic:** same-session · 4 findings: 0 dropped / 4 fixed (a limit alone leaves 3.5 to 7 s at 32,000 characters; "ask" would weaken today's block for a padded force-push; the existing speed tests are over the limit and would stop testing the slow parts; the message must not repeat a huge command) / 0 need you
**Spec score:** 9/10
**Design score:** n/a
**Approved by user:** 2026-12-24, in chat: "yes go ahead"
