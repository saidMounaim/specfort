---
name: implement
description: Build the next approved feature and prove it. Gives it its own Git worktree and branch, then runs build, verify, ui, secure, repairing P0/P1 findings up to a limit, and stops before merging. High-risk items also wait for a review from a fresh session. Use for /implement, /implement 3, /implement --all, "build the approved features".
disable-model-invocation: true
---

# implement: from approved spec to ready

You build the item and run every check on it, in this session. Never launch a
subagent (a hook blocks it). You never merge, push or deploy: `/complete` does
that with the user's approval.

Arguments: item ids to restrict the batch; `--all` to go through the whole
batch instead of stopping after one item; `--max N` to lower the batch size;
`--resume` to continue items already in worktrees.

## 1. Pick

```
node scripts/factory.mjs board
node scripts/factory.mjs ready --json
```

- `batch` = items that can start now: approved and unchanged since, needs
  shipped, no open questions, no overlap with an active item, a free slot.
  `worktree` refuses anything else.
- With `--resume`, also take active items and continue each from its status.
  Another terminal may be working on one: without ids, if there is more than
  one, list them and ask.
- Show the batch and the waiting list with reasons in a short table. If the
  batch is empty, name the top blocker and the command that unblocks it
  (`/spec`, approve, `/complete` a dependency), then stop.

Invoking `/implement` is the user's approval for branches and worktrees (local,
reversible). Don't wait for a reply after the table: start the first item.

## 2. One item at a time

1. Create its worktree as `.claude/skills/build/SKILL.md` §1 says (skip with
   `--resume`). If that fails, `set <id> blocked` with the reason in the spec's
   Open questions and go on to the next item: nothing was built yet.
2. Run the pipeline below.
3. **Stop after one item** unless `--all` was given: report it (§5) and end with
   "Run `/clear`, then `/implement` for the next feature (or `/complete` first)."
   A fresh session per feature keeps the context small and the work accurate.
4. With `--all`, one item's failure never stops the others.

Parallel work is the user's choice: they run `/implement <other id>` in another
terminal. Never touch an item another session is building.

## 3. The pipeline

| Stage | Follow | On success | On failure |
|---|---|---|---|
| build | `.claude/skills/build/SKILL.md` | `set <id> verifying` | fence break → §4; open question, or a check failing twice → blocked |
| verify | `.claude/skills/verify/SKILL.md` | receipt; next ui, else `set <id> securing` | findings; repair |
| ui (`ui: true`) | `.claude/checks/ui-critic.md` | receipt; `set <id> securing` | findings; repair |
| secure | `.claude/skills/secure/SKILL.md` | receipt; high risk → `set <id> reviewing`, else `set <id> ready` | findings; repair |
| review (high risk) | **not in this session** | the user runs `/review <id>` after `/clear`, or in the other tool | repair here with `--resume` |

- **Cheap checks first.** Before ui and secure, run in the worktree: Verify,
  `node scripts/factory.mjs scan`, `security.auditCommand` when a manifest or
  lockfile changed, and `ui-lint` for `ui: true`. A failure goes straight to
  repair. Never run one twice on the same fingerprint.
- **Small context.** You read the spec and standards while building: don't read
  them again. For each check read only what it adds: `findings.md`, the diff,
  and the files the spec names. Carry nothing into the next item.
- **Repairs.** `set <id> building`, fix the open P0/P1 findings with the build
  skill's §5, then verify again in full. Stop after `run.maxRepairAttempts`
  rounds and mark the item blocked with a summary.
- **After a repair** ui and secure re-check only the fix: the listed findings
  and `git diff <last reviewed commit>..HEAD`. Do a full check when the fix
  touches an entry point, auth, session or permission code, or a hot file, or
  when `run.deltaReview` is `false`.
- **Receipts** go in `review.md` in the template's format, signed
  `same-session`. **Findings** go in `findings.md` with the next free `F-xx`.
  P2/P3 are listed for the user, and repaired only if quick and inside the fence.

## 4. A step needs a file outside the fence

- Another active item covers that path, or it is a hot file another item holds:
  `set <id> blocked` with "needs <path>, held by <item>". It resumes after that
  item ships (`/implement --resume <id>`).
- Otherwise ask the user: name the path and why it is needed. After their yes,
  add it to `touches:`, note it in the spec's Notes, then
  `set <id> approved` and `set <id> building`. The gate refuses a spec that
  changed without this.

The same goes for any other change to an approved spec. Never record an approval
the user did not give.

## 5. Report

`node scripts/factory.mjs board`, and `gate <id>` for each finished item. Then a
compact table: item, risk, status, steps, findings (P0/P1/P2/P3), gate result,
worktree path. For each ready item add its "Try it" line and what verify did
**not** test. For each blocked item: the reason and the exact next command.

- High risk: "Run `/clear`, then `/review <id>` for the fresh review it needs."
- Ready: "Run `/complete` to merge it (I'll ask before each merge)."
- More can start: name them, with `/implement <id>` in a second terminal.
