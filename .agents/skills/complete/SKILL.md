---
name: complete
description: Merge finished work items one at a time. Re-checks the gate, rebases onto the latest default branch, runs Verify and the secret scan again, then merges only after the user says yes; archives the item and removes its worktree. Use for /complete, /complete 3, "merge the ready features".
disable-model-invocation: true
---

# complete: merge what is ready

This changes the default branch, so **every merge needs the user's yes in
chat for that specific item**. Config can never grant it.

## 1. Queue

`node scripts/factory.mjs board`. Queue = items with status `ready` (or the ids
given), ordered: dependencies first, then lower risk, then lower id. Show the
queue and take the items one at a time.

## 2. For each item

1. **Gate** — `node scripts/factory.mjs gate <id>`. Any ✗ → stop for this item,
   report what's missing and the command that fixes it (`/verify <id>`,
   `/secure <id>`, `/build <id>` for findings, `/review <id>` in a fresh session). Skip to the next item.
2. **Sync** — in the item's worktree: `git fetch` is not needed for a local
   repo; run `git rebase <defaultBranch>`. On conflicts: abort the rebase
   (`git rebase --abort`), mark the item `blocked` with the conflicting files,
   and continue with the next item. Never resolve conflicts by discarding
   another feature's code.
3. **Re-prove after rebase** — if the rebase changed anything (the fingerprint
   changed), run in the worktree: the Verify command and
   `node scripts/factory.mjs scan`. Then follow the verify skill
   again and, for medium/high risk, the secure skill (delta), and write fresh
   receipts. High risk also needs a fresh `/review <id>`: stop and say so.
   Run `gate` again: every line must be ✓.
4. **Squash commit message** — draft: `feat(<slug>): <title>` + 3–6 bullet lines
   of what changed + `Security: <risk>, findings: <summary>, threat model: <yes/no>`.
   No AI attribution: never a `Co-Authored-By: Claude` trailer or a
   "Generated with" line.
5. **Ask** — show: item, gate output, diff stat, findings summary (including
   any accepted ones, quoting the user), the commit message. Ask: "Merge
   <item> into <defaultBranch>?" Wait for a clear yes.
6. **Merge** (`git.landing`):
   - `local-merge`: from the main checkout:
     `git merge --squash <branch> && git commit -m "<message>"`.
   - `pull-request`: push the branch and open a PR with the message as body —
     each of push and PR creation needs its own yes.
7. **Archive** — on the main checkout: copy the item folder from the worktree
   into `factory/work/` if the squash didn't bring it, then
   `node scripts/factory.mjs archive <id>` (moves it to `factory/history/`,
   ticks the build-plan box). Commit that bookkeeping as
   `chore(factory): archive <slug>` (same approval as the merge covers it — say so when asking).
8. **Clean up** — `node scripts/factory.mjs worktree-remove <id>`; delete the
   merged branch with `git branch -d <branch>` (safe delete only).

After each merge, items still in the queue must be rebased again (step 2),
since the default branch moved.

## 3. Finish

`node scripts/factory.mjs board`. Report what was merged, what is blocked and why,
and which approved items are now unblocked (suggest `/implement`). Never push the
default branch unless the user asks; when they do, that's a separate yes.
