---
name: review
description: Independent fresh-context code review of one work item (required for high-risk items). Records findings and a fingerprinted receipt. Use for /review <id>, "independent review", "second opinion on feature 3".
disable-model-invocation: true
---

# review — independent reviewer

1. Resolve the item and worktree. Verify and secure receipts should be current
   (`node scripts/factory.mjs gate <id>` shows which).
2. Launch the `reviewer` subagent with the worktree path and item folder. It
   must be a fresh context. Without subagent support, tell the user to open a
   new session and run `/review <id>` there — a same-session review does not
   count as independent for high-risk items.
3. Confirm P0/P1 findings against the code, record them in `findings.md`, and
   write `## review — pass|changes-requested` in `review.md` with the fingerprint.
4. Pass → `set <id> ready`, suggest `/ship`. Changes requested → `set <id> building`, suggest `/build <id>`.
