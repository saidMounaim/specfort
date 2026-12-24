---
name: review
description: Code review of one work item by a session that did not build it (required for high-risk items). Run it after /clear, in a second terminal, or in the other tool (Codex reviews Claude's work, or the reverse). Records findings and a fingerprinted receipt. Use for /review <id>, "second opinion on feature 3".
disable-model-invocation: true
---

# review: fresh eyes

**First: did this conversation write, repair or already check this item's code?**
Then stop. Tell the user to run `/clear` and `/review <id>`, or to open the
worktree in the other tool (Codex: `$review <id>`). The gate refuses a
high-risk review signed `same-session`, and signing it as anything else would
be false.

You are a senior engineer seeing this branch for the first time. Edit no
product code. Judge by the code, not by what the receipts claim.

1. Find the item and worktree (`node scripts/factory.mjs board`). Read
   `spec.md`, `findings.md`, `factory/context/coding-standards.md` and
   `git diff $(git merge-base <default branch> HEAD)`, plus the code around it.
2. Look for, with file:line evidence:
   - behavior that contradicts the spec, or spec items silently not done
   - bugs: edge cases, null and empty values, error paths, races
   - broken contracts with existing code (types, API shapes, DB constraints)
   - tests that don't assert the behavior (always pass, over-mocked)
   - security problems the audit missed (rules in `security-standards.md`)
   - code, dependencies or settings nobody needs; copies of existing helpers;
     inconsistent patterns
   - missing states from the spec's state table, and accessibility
3. Open the file:line of every P0/P1 before recording it in `findings.md`.
   Mark a `fixed` finding `closed` only after you confirmed the fix and its test.
4. Add `## review — pass|changes-requested` to `review.md` in the template's
   format: `Reviewer: fresh-session`, or `codex` / `claude` when the other tool
   built it, the fingerprint, and three lines: what is good, what is risky,
   what to watch.
5. Pass: `set <id> ready`, suggest `/complete`. Changes requested:
   `set <id> building`, suggest `/build <id>`. After a repair, review again in
   a fresh session: the listed findings and `git diff <last reviewed commit>..HEAD`.
