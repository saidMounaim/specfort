---
name: run
description: Build several approved features in parallel. Picks every approved spec that is unblocked and does not overlap another, gives each its own Git worktree and branch, and drives each through build → verify → secure → (review), with one builder agent per item and every check in the main session, repairing P0/P1 findings by messaging the same builder, up to a limit. Stops before merging. Use for /run, /run 3 5, "build the approved features", "run the factory".
disable-model-invocation: true
---

# run — the parallel pipeline

You are the orchestrator. You stay on the main checkout, keep the board current,
delegate only building to `builder` subagents (one per item, in parallel), and
run every check (verify, ui, security, review) yourself. You never merge, push or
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

## 3. Drive each item through the pipeline (parallel builds, checks here)

Only building uses agents: one `builder` per item, so features are built in
parallel. Every check (verify, ui, secure, review) runs in this session by
following its checklist in `.claude/checks/` exactly. Never launch any other
subagent.

### 3.1 Stages

| Stage | Who | On success | On failure |
|---|---|---|---|
| build | `builder` agent | `set <id> verifying` | FENCE → §4; QUESTION → blocked; failing check after 2 tries → blocked |
| verify | this session (`verifier.md`) | `verify — pass` receipt; next: ui, else secure | fail receipt; gaps → findings (P1 for missing AC/AB evidence); repair |
| ui (`ui: true`) | this session (`ui-critic.md`) | `ui — pass` receipt (score, evidence); `set <id> securing` | findings; repair |
| secure | this session (`security-auditor.md`) | `secure — pass` receipt; review needed → `set <id> reviewing`, else `set <id> ready` | findings; repair |
| review (high risk) | this session (`reviewer.md`) | `review — pass` receipt; `set <id> ready` | findings; repair |

### 3.2 Cheap checks first

Before the ui, secure or review check, run in the worktree: the Verify command
of each touched root (skip if verify just ran it on the same fingerprint),
`node scripts/factory.mjs scan`, `security.auditCommand` when a manifest or
lockfile changed, and `node scripts/factory.mjs ui-lint` for `ui: true`. Any
failure goes straight to repair with the exact output; don't spend a review on
code that is already broken. Reuse these results in the checks; never run them
twice on the same fingerprint.

### 3.3 Keep the context small

For each check, read only what its checklist lists: `spec.md` (the sections
that stage needs), `findings.md`, the diff, the files the spec names and the
standards sections that apply. Open other files only to follow a concrete code
path. Never "explore the project".

### 3.4 Repairs go back to the same builder

When a check fails, send the findings to the **same** builder with
`SendMessage` (by the name or id returned when you launched it): "Fix open
P0/P1 findings F-xx…, add regression tests, mark them fixed, report again." It
still knows the code, so a repair is a message, not a new agent. Start a new
`builder` only if the old one cannot be reached; give it just the spec, the
findings and the files they cite. Stop after `run.maxRepairAttempts` and mark
the item blocked with a summary.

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

### 3.6 Move items independently

Launch every builder in one message; they run in the background and you are
notified as each finishes. As soon as one returns, run that item's checks here
one after another, then go back to the next finished builder. One item's
failure never stops another.

### Recording rules (you write these files, in the item's worktree folder)
- **Receipts** go in `review.md` using the template's format, with the
  FINGERPRINT, `Commit:` sha, reviewer `same-session`,
  date, and the evidence lines.
- **Findings** go in `findings.md` with the next free `F-xx` id, never reusing ids.
  Verify the evidence for each P0/P1 before recording (open the file:line).
- P2/P3 findings are recorded but don't send the item back unless they are
  quick and inside the fence; list them for the user.

Without subagent support, build in this session too, one item at a time.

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
