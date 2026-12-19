---
name: run
description: Build several approved features in parallel. Picks every approved spec that is unblocked and does not overlap another, gives each its own Git worktree and branch, and drives each through build → verify → secure → (review) with fresh subagents, repairing P0/P1 findings up to a limit. Stops before merging. Use for /run, /run 3 5, "build the approved features", "run the factory".
disable-model-invocation: true
---

# run — the parallel pipeline

You are the orchestrator. You stay on the main checkout, keep the board current,
and delegate all building and reviewing to subagents. You never merge, push or
deploy; `/ship` does landing with the user's approval.

Arguments: optional item ids to restrict the batch; `--max N` to lower
concurrency; `--resume` to continue items already in worktrees.

## 1. Plan the batch

```
node scripts/factory.mjs board
node scripts/factory.mjs ready --json
```

- `batch` = items that can start now (approved, needs shipped, no open
  questions, fence doesn't overlap any active item, within `maxConcurrent`).
- With `--resume`, also take active items (status building/verifying/securing/
  reviewing) and continue each from its current status.
- Show the user the batch and the waiting list with reasons in a short table.
  If the batch is empty, explain the top blocker and the command that unblocks
  it (`/spec`, approve, `/ship` a dependency), then stop.
- Two batch items that touch the same **hot file** must not both run: keep the
  lower id, leave the other waiting (the CLI already does this for active
  items; double-check `hot` in the JSON for the batch itself).

Starting builds creates branches and worktrees (local, reversible), which the
user asked for by invoking `/run`. No further approval needed for that.

## 2. Create worktrees

For each batch item: `node scripts/factory.mjs worktree <id>`. It creates the
branch from the default branch, moves the item folder into the worktree and sets
status `building`. Collect each `worktree` path. If an item fails, mark it
blocked (`set <id> blocked`) with the reason in its spec's Open questions and
continue with the others.

## 3. Drive each item through the pipeline (parallel)

Run items concurrently: in **one message**, launch one subagent per item for the
current stage. Wait for all, then process results and launch the next stage
for every item that is ready for it. Items move independently — one item's
failure never stops another.

| Stage | Subagent | On success | On failure |
|---|---|---|---|
| build | `builder` (worktree path, item folder) | `set <id> verifying` | FENCE → see §4; QUESTION → blocked; failing check after 2 tries → blocked |
| verify | `verifier` | write `verify — pass` receipt; `ui: true` → ui stage, else `set <id> securing` | write fail receipt; gaps → findings (P1 for missing AC/AB evidence); back to build |
| ui (`ui: true`) | `ui-critic` (runs `ui-lint` first) | write `ui — pass` receipt (score, screenshots); `set <id> securing` | append findings; back to build |
| secure | `security-auditor` | write `secure — pass` receipt; high risk → `set <id> reviewing`, else `set <id> ready` | append findings; back to build (repair) |
| review (high risk, or `gates.independentReview: always`) | `reviewer` | write `review — pass` receipt; `set <id> ready` | append findings; back to build |

Recording rules (you write these files, in the item's worktree folder):
- **Receipts** go in `review.md` using the template's format, with the
  subagent's FINGERPRINT, reviewer `fresh subagent`, date, and the evidence lines.
- **Findings** go in `findings.md` with the next free `F-xx` id, never reusing ids.
  Verify the evidence for each P0/P1 before recording (open the file:line).
- A repair pass sends the builder back with "fix open P0/P1 findings first".
  After a repair, re-run verify and secure — earlier receipts are stale by
  fingerprint. Stop repairing an item after `run.maxRepairAttempts` and mark it
  blocked with a summary.
- P2/P3 findings are recorded but don't send the item back unless they are
  quick and inside the fence; list them for the user.

Without subagent support, run stages in the same session one item at a time and
label receipts `same-session`.

## 4. Fence breaks and conflicts

When a builder reports `FENCE: <path>`:
- If no other active item's `touches` overlap that path and it isn't a hot file
  held by another item: add it to this item's `touches:` (note it in the spec's
  Notes), then resume the builder.
- Otherwise mark this item `blocked` with "needs <path>, held by <other item>"
  and continue. It resumes after the other item ships (`/run --resume`).

Never let two worktrees edit the same file.

## 5. Report

When every item is `ready` or `blocked`:

```
node scripts/factory.mjs board
node scripts/factory.mjs gate <id>    # for each ready item
```

Report a compact table: item, risk, status, design score, steps, findings (P0/P1/P2/P3 counts),
gate result, worktree path. For each ready item add one "Try it" line from its
spec's manual test plan. For each blocked item: the reason and the exact next
command. Finish with: "Run `/ship` to land the ready items (I'll ask before each merge)."

Then, if more approved items became startable and slots are free, offer to
start the next batch.
