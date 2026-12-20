---
name: forge
description: Build the next approved feature in this session. Picks the approved specs that are unblocked and do not overlap another, gives the first its own Git worktree and branch, drives it through build → verify → ui → secure → (review) itself, repairing P0/P1 findings up to a limit, then stops so the user can /clear (--all keeps going through the batch). No subagents. Stops before merging. Use for /forge, /forge 3, /forge --all, "build the approved features", "run the factory".
disable-model-invocation: true
---

# run — the pipeline, in one session

You are the orchestrator and you build. You do everything in this session:
build each item, then run every check (verify, ui, security, review) on it.
Never launch a subagent (a hook blocks it). Items get separate worktrees and
branches so they stay isolated and land independently, but you work on them
one at a time. You never merge, push or deploy; `/land` does landing with the
user's approval.

Arguments: optional item ids to restrict the batch; `--all` to go through the
whole batch instead of stopping after one item; `--max N` to lower the batch
size; `--resume` to continue items already in worktrees.

## 1. Plan the batch

```
node scripts/factory.mjs board
node scripts/factory.mjs ready --json
```

- `batch` = items that can start now (approved, needs shipped, no open
  questions, fence doesn't overlap any active item, within `maxConcurrent`).
- With `--resume`, also take active items (status building/verifying/securing/
  reviewing) and continue each from its current status. Another terminal may
  be working on one of them: without ids, if more than one such item exists,
  list them and ask which to resume.
- Show the user the batch and the waiting list with reasons in a short table.
  If the batch is empty, explain the top blocker and the command that unblocks
  it (`/spec`, approve, `/land` a dependency), then stop.
- Two batch items that touch the same **hot file** must not both run: keep the
  lower id, leave the other waiting (the CLI already does this for active
  items; double-check `hot` in the JSON for the batch itself).

Starting builds creates branches and worktrees (local, reversible), which the
user asked for by invoking `/forge`. No further approval needed for that.
Don't wait for a reply after showing the table: start the first item.

## 2. One item at a time

Take the batch items in id order. Finish an item (`ready` or `blocked`) before
starting the next, so this session only ever has one item `building`:

1. Create its worktree as `.claude/skills/build/SKILL.md` §1 says (skip with
   `--resume`): `node scripts/factory.mjs worktree <id>`, then its `setup`
   commands. If it fails, mark the item blocked (`set <id> blocked`) with the
   reason in its spec's Open questions and go on to the next item.
2. Run the pipeline below on it.
3. **Stop after one item** unless `--all` was given: report it (§5) and end
   with "Run `/clear`, then `/forge` for the next feature (or `/land` first)."
   A fresh session per feature keeps the context small and the work accurate.
   Blocked on its first stage (worktree or setup failure, open question)?
   Then go on to the next item instead: nothing was built yet.
4. With `--all`, one item's failure never stops the others.

Parallel work is the user's choice, not yours: they open another terminal and
run `/forge <other id>` there. Never touch an item another session is building.

## 3. The pipeline for one item

Every stage runs here. Checks follow their checklist in `.claude/checks/`
exactly. Before a check, switch roles: you are checking the work, not
defending it.

### 3.1 Stages

| Stage | How | On success | On failure |
|---|---|---|---|
| build | `.claude/skills/build/SKILL.md` | `set <id> verifying` | fence break → §4; open question → blocked; failing check after 2 tries → blocked |
| verify | `verifier.md` | `verify — pass` receipt; next: ui, else secure | fail receipt; gaps → findings (P1 for missing AC/AB evidence); repair |
| ui (`ui: true`) | `ui-critic.md` | `ui — pass` receipt (score, evidence); `set <id> securing` | findings; repair |
| secure | `security-auditor.md` | `secure — pass` receipt; review needed → `set <id> reviewing`, else `set <id> ready` | findings; repair |
| review (high risk) | `reviewer.md` | `review — pass` receipt; `set <id> ready` | findings; repair |

### 3.2 Cheap checks first

Before the ui, secure or review check, run in the worktree: the Verify command
of each touched root (skip if verify just ran it on the same fingerprint),
`node scripts/factory.mjs scan`, `security.auditCommand` when a manifest or
lockfile changed, and `node scripts/factory.mjs ui-lint` for `ui: true`. Any
failure goes straight to repair with the exact output; don't spend a review on
code that is already broken. Reuse these results in the checks; never run them
twice on the same fingerprint.

### 3.3 Keep the context small

You already read the spec and the standards while building: don't read them
again for the checks. For each check, read only what its checklist adds:
`findings.md`, the diff (`git -C "WT" diff <default>...HEAD`), and the files
the spec names. Open other files only to follow a concrete code path. Never
"explore the project". When an item is done, carry nothing from it into the
next one except its one-line result for the report.

### 3.4 Repairs

When a check fails, set `building`, fix the open P0/P1 findings yourself with
the build procedure's §5 (test first, mark `fixed`, commit), then go back to
verify. Stop after `run.maxRepairAttempts` repair rounds and mark the item
blocked with a summary.

### 3.5 After a repair, re-check only the fix

Every receipt also records `Commit: <HEAD sha>`. After a repair:
- verify runs again in full (it is cheap: the same commands).
- the secure check (and ui / review if they failed) re-checks with
  `DELTA: <last reviewed commit>..HEAD` plus the finding ids: confirm those
  findings are really fixed and review only `git diff <sha>..HEAD`, then
  re-run the tools. The new receipt carries the new fingerprint.
- a **full** check instead when the fix adds or changes an entry point,
  auth/session/permission code or a hot file, or when `run.deltaReview` is
  `false`.

### Recording rules (you write these files, in the item's worktree folder)
- **Receipts** go in `review.md` using the template's format, with the
  FINGERPRINT, `Commit:` sha, reviewer `same-session`,
  date, and the evidence lines.
- **Findings** go in `findings.md` with the next free `F-xx` id, never reusing ids.
  Verify the evidence for each P0/P1 before recording (open the file:line).
- P2/P3 findings are recorded but don't trigger a repair unless they are
  quick and inside the fence; list them for the user.

## 4. Fence breaks and conflicts

When a step needs a path outside the item's `touches:`:
- If no other active item's `touches` overlap that path and it isn't a hot file
  held by another item: add it to this item's `touches:` (note it in the spec's
  Notes), then continue.
- Otherwise mark this item `blocked` with "needs <path>, held by <other item>"
  and report it (with `--all`, go on to the next item). It resumes after the
  other item ships (`/forge --resume <id>`).

Never let two worktrees edit the same file.

## 5. Report

When the item (or with `--all`, every item) is `ready` or `blocked`:

```
node scripts/factory.mjs board
node scripts/factory.mjs gate <id>    # for each ready item
```

Report a compact table: item, risk, status, design score, steps, findings (P0/P1/P2/P3 counts),
gate result, worktree path. For each ready item add one "Try it" line from its
spec's manual test plan. For each blocked item: the reason and the exact next
command. Finish with: "Run `/land` to land the ready items (I'll ask before each merge)."

Then, if more approved items can start, name them and the command: `/clear`
then `/forge`, or `/forge <id>` in a second terminal for parallel work.
