---
name: run
description: Build several approved features in parallel. Picks every approved spec that is unblocked and does not overlap another, gives each its own Git worktree and branch, and drives each through build → verify → secure → (review), using fresh agents only where they matter (always a fresh security-auditor), repairing P0/P1 findings by messaging the same builder, up to a limit. Stops before merging. Use for /run, /run 3 5, "build the approved features", "run the factory".
disable-model-invocation: true
---

# run — the parallel pipeline

You are the orchestrator. You stay on the main checkout, keep the board current,
delegate building and the independent reviews to subagents, and do the cheap,
mechanical checks (verify, lint, scans) yourself. You never merge, push or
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

## 3. Drive each item through the pipeline (parallel, lean)

Goal: strong gates with as few agents and tokens as possible. Settings live in
`factory/config.json → run.agents`.

### 3.1 Agents by risk

| Risk | Fresh agents per item | Done in this session |
|---|---|---|
| low | `builder`, `security-auditor` | verify, ui check |
| medium | + `ui-critic` when `ui: true` | verify |
| high | + `verifier`, + `reviewer` | cheap checks only |

Overrides: `run.agents.verifier` (`when-high` default · `always` · `never`),
`run.agents.uiCritic` (`when-medium-or-high` default · `always` · `never`),
`gates.independentReview` for the reviewer. The `security-auditor` is always a
fresh agent — never replace it with a same-session review. A stage done in this
session follows that agent's prompt in `.claude/agents/` exactly and its receipt
says `Reviewer: same-session`.

### 3.2 Stages

| Stage | Who | On success | On failure |
|---|---|---|---|
| build | `builder` | `set <id> verifying` | FENCE → §4; QUESTION → blocked; failing check after 2 tries → blocked |
| verify | this session (follow `verifier.md`), or `verifier` per 3.1 | `verify — pass` receipt; next: ui, else secure | fail receipt; gaps → findings (P1 for missing AC/AB evidence); repair |
| ui (`ui: true`) | `ui-critic` per 3.1, else this session (follow `ui-critic.md`) | `ui — pass` receipt (score, evidence); `set <id> securing` | findings; repair |
| secure | `security-auditor` (fresh, always) | `secure — pass` receipt; reviewer needed → `set <id> reviewing`, else `set <id> ready` | findings; repair |
| review (high risk, or `independentReview: always`) | `reviewer` | `review — pass` receipt; `set <id> ready` | findings; repair |

### 3.3 Cheap checks before any reviewer agent

Before launching `ui-critic`, `security-auditor` or `reviewer`, run in the
worktree (free, no agent): the Verify command of each touched root (skip if a
same-session verify just ran it on the same fingerprint),
`node scripts/factory.mjs scan`, `security.auditCommand` when a manifest or
lockfile changed, and `node scripts/factory.mjs ui-lint` for `ui: true`. Any
failure goes straight to repair with the exact output — no reviewer agent is
spent on code that is already broken. Pass the results to the next agent as
`ALREADY RUN:` so it does not run them again.

### 3.4 Short reading list for every agent

Each prompt gives: worktree path, item folder, and a `READING LIST` — `spec.md`
(the sections that stage needs), `findings.md`, the diff command, the files
the spec names and the standards sections that apply (the S-controls cited in
§5, the coding-standards "This project" section). Tell the agent to read only
that list and open other files only to follow a concrete code path. Never
"explore the project".

### 3.5 Repairs go back to the same builder

When a stage fails, send the findings to the **same** builder with
`SendMessage` (by the name or id returned when you launched it): "Fix open
P0/P1 findings F-xx…, add regression tests, mark them fixed, report again." It
still knows the code, so a repair is a message, not a new agent. Start a new
`builder` only if the old one cannot be reached; give it just the spec, the
findings and the files they cite. Stop after `run.maxRepairAttempts` and mark
the item blocked with a summary.

### 3.6 After a repair, re-check only the fix

Every receipt also records `Commit: <HEAD sha>`. After a repair:
- verify runs again in full (it is cheap: the same commands).
- the secure stage (and ui / review if they failed) gets `DELTA: <last
  reviewed commit>..HEAD` plus the finding ids: the agent checks those
  findings are really fixed and reviews only `git diff <sha>..HEAD`, then
  re-runs its tools. Its new receipt carries the new fingerprint.
- a **full** review instead when the fix adds or changes an entry point,
  auth/session/permission code or a hot file, or when `run.deltaReview` is
  `false`.

### 3.7 Move items independently

Do not wait for every item to finish a stage. Launch the first stage for all
items in one message; agents run in the background and you are notified as
each finishes. As soon as one returns, record its result and start that
item's next stage at once. One item's failure never stops another.

### Recording rules (you write these files, in the item's worktree folder)
- **Receipts** go in `review.md` using the template's format, with the
  FINGERPRINT, `Commit:` sha, reviewer `fresh subagent` or `same-session`,
  date, and the evidence lines.
- **Findings** go in `findings.md` with the next free `F-xx` id, never reusing ids.
  Verify the evidence for each P0/P1 before recording (open the file:line).
- P2/P3 findings are recorded but don't send the item back unless they are
  quick and inside the fence; list them for the user.

Without subagent support, run stages in the same session one item at a time and
label receipts `same-session` (the security review is then weaker — say so).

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
