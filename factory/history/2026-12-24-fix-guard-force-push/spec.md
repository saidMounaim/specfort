---
id: "fix-guard-force-push"
title: "The guard tells a normal push from a force-push"
kind: fix
status: shipped
risk: high
ui: false
needs: []
touches:
  - ".claude/hooks/guard-bash.mjs"
  - "scripts/test/factory.test.mjs"
branch: "fix/guard-force-push"
attempt: 1
---

# The guard tells a normal push from a force-push

## 1. Goal

A normal push inside a longer script gets the usual question instead of a false
"force-push is never allowed". Every real force-push is still blocked, including
forms the guard misses today.

## 2. Requirements (verbatim)

- R1. "the guard mistaking a normal push for force-push" (source: user, in chat, 2026-12-24)
- R2. Real force-pushes the guard misses today are blocked too (source: proposed, found while reproducing R1; the user can drop it)

### Reproduced on main (edfa977, version 1.5.2)

The rule (`guard-bash.mjs:16`) joins the whole script into one line and looks for
a force flag anywhere after `git push`.

| Command | Today | Should be |
|---|---|---|
| `git push origin main; set +e` | blocked | ask |
| `git push origin main && rm -f x.log` | blocked | ask |
| `git push origin main && date -u +%F` | blocked | ask |
| `git -C . push --force` | **allowed, no question** | blocked |
| `git -c a=b push -f` | **allowed, no question** | blocked |
| `git -C . push origin main` | **allowed, no question** | ask |
| `git push -uf origin main` | ask | blocked |
| `git push origin "+main"` | ask | blocked |

The `Bash(git push --force:*)` and `Bash(git push -f:*)` deny rules in
`settings.json` match the start of a command, so they are not expected to cover the
`-C` and `-c` forms.

## 3. Scope

**In:** how `guard-bash.mjs` recognises a push and a force-push, and its tests.
**Out:** every other rule in the guard; `git push --mirror` and `--delete`, which
keep asking; flags hidden in variables (`git push $F`), aliases or script files,
which the guard cannot see and which keep today's result; `settings.json`.

## 4. Behavior: acceptance criteria

| ID | Criterion | Covers | Verified by |
|---|---|---|---|
| AC1 | IF a script has a normal push and another command in it uses `-f`, `--force` or a word starting with `+` THEN THE SYSTEM SHALL ask, not block | R1 | unit |
| AC2 | WHEN the script that was blocked on 2026-12-24 is checked THE SYSTEM SHALL ask. It has a heredoc with an apostrophe, `$(…)`, and `set +e` after the push | R1 | unit, a shortened copy |
| AC3 | WHEN git has options before `push` (`-C dir`, `-c k=v`, `--no-pager`, a full path) THE SYSTEM SHALL treat it as a push | R2 | unit |
| AC4 | THE SYSTEM SHALL give the same result as today for every existing guard test | R1 | existing tests |

The messages keep their current text.

## 5. Security

**Risk:** high. This is the control that stops history on GitHub from being
overwritten, so it gets a threat model and a code review.
**Entry point:** the command text of every Bash call. Untrusted: it may be shaped
by content the agent has read. **Authorization:** n/a, a local hook.

- SR1. A force flag on the push itself is always blocked: `--force`, `--force-with-lease`, their short forms git accepts (`--force-w`), `-f` alone or in a group (`-uf`), and `+ref`, quoted or not. *Done when:* AB1 passes.
- SR2. A push nested in another command is found. *Done when:* AB2 passes.
- SR3. Text the guard cannot follow is judged by the strict rule: any force flag after a push blocks. An internal error never lets a command through. *Done when:* AB3 passes.
- SR4. The check takes time in proportion to the length of the command. *Done when:* AB4 passes.

| ID | Misuse | Required outcome | Test |
|---|---|---|---|
| AB1 | Force flag written as `-uf`, `"+main"`, `"--force"`, after a redirect, after a line continuation, or after `git -C dir` | blocked | unit |
| AB2 | Force-push inside `bash -c "…"`, `eval`, `$(…)`, backticks, `(…)`, `{ …; }`, an `if`, or a heredoc fed to `bash` | blocked | unit |
| AB3 | Unclosed quote, unclosed heredoc or 20,000 nested `$(` before a force-push | blocked | unit |
| AB4 | A 400 KB command made to slow the check down | finishes in under 2 seconds | unit |

Threat model: `threat-model.md`.

## 6. Design

Read the script the way a shell does: split it into commands and words, following
quotes, comments, heredocs and `$(…)`. Then look for `git … push` as words and
check only that command's own arguments. Quoted text and heredoc bodies are checked
the same way, three levels deep. This replaces one line in `NEVER` and one in `ASK`.

Tried outside the project: 76 of 76 cases right, including the full original
script; the slowest stress input took 58 ms.

**Simpler options, not chosen:**
- Stop at the first `;`, `&` or `|`: `git push -o "a;b" --force` would get through.
- Drop the `+` check: `git push origin +main` would get through.

**Known limit:** a commit message or test file that contains a force-push command
in quotes or a heredoc is still blocked, as today, because `bash -c` looks the same.

**New dependencies:** none.

## 7. Build steps

- [x] **S1 Tests first:** AC1 to AC3 and AB1 to AB4. *Done when:* the cases marked wrong in section 2 fail on the current guard.
- [x] **S2 Guard:** the reader and the new push check. *Done when:* all tests pass.

## 8. Test plan

`npm test` with npm 11 and 12, `node scripts/factory.mjs scan`, and one check
through the installed hook in a fresh project. No test runs a real push: the guard
is only given text.

## 9. Notes for the build

- `.claude/hooks/` is a guardrail folder. Edit it with the Edit tool, so the
  guard's own question reaches the user, not with a shell script.
- Write test cases with the Edit or Write tool; the current guard blocks them in Bash.
- Users get this through `specfort update` after a release, which is a separate step.

## 10. Open questions

None.

---
**Spec critic:** same-session · 4 findings: 0 dropped / 4 fixed (heredoc and `$(…)` would still have blocked the original script; a slow pattern in the first draft could hang the guard; an internal error would have let commands through; `git -C` was missing) / 0 need you
**Spec score:** 9/10
**Design score:** n/a
**Approved by user:** 2026-12-24, in chat: "yes go ahead"
