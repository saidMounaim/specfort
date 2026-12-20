---
name: review
description: Independent code review of one work item (required for high-risk items). Records findings and a fingerprinted receipt. Use for /review <id>, "independent review", "second opinion on feature 3".
disable-model-invocation: true
---

# review — code review

1. Resolve the item and worktree. Verify and secure receipts should be current
   (`node scripts/factory.mjs gate <id>` shows which).
2. Follow `.claude/checks/reviewer.md` yourself, in this session (no
   subagent). Label the receipt `same-session`.
3. Confirm P0/P1 findings against the code, record them in `findings.md`, and
   write `## review — pass|changes-requested` in `review.md` with the fingerprint.
4. Pass → `set <id> ready`, suggest `/land`. Changes requested → `set <id> building`, suggest `/build <id>`.
