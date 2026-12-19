# Gate receipts

Each gate appends one receipt. A receipt is valid only for the diff fingerprint
it records; `node scripts/factory.mjs gate <slug>` marks it stale when the
branch changes after it.

<!--
## verify — pass
- When: <ISO date> · Reviewer: <fresh subagent | same-session> · Model: <id or unknown>
- Fingerprint: <sha from `node scripts/factory.mjs fingerprint`> · Commit: <HEAD sha>
- Evidence: <commands run + result lines; AC ids proven>
-->
