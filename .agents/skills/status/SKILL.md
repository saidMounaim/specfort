---
name: status
description: Read-only overview of the whole factory — every work item across all worktrees, what's blocked and why, what can start next, and the single best next command. Use for /status, "where are we", "what's next", "show the board".
---

# status — read-only

1. `node scripts/factory.mjs board` and `node scripts/factory.mjs ready`.
2. For each item in `ready` status, `node scripts/factory.mjs gate <id>` (read-only).
3. Count open findings by severity across active items (grep `findings.md`).

Reply in under 15 lines: a compact board (in flight / ready to ship / blocked /
next up), open P0/P1 count, and **one** recommended next command with a
one-line reason. Change nothing.
