# Gate receipts

Each gate appends one receipt. A receipt is valid only for the diff fingerprint
it records; `node scripts/factory.mjs gate <slug>` marks it stale when the
branch changes after it. A high-risk review must not be signed `same-session`.

<!--
## verify — pass
- When: <ISO date> · Reviewer: same-session | fresh-session | codex | claude · Model: <id or unknown>
- Fingerprint: <sha from `node scripts/factory.mjs fingerprint`> · Commit: <HEAD sha>
- Evidence: <commands run + result lines; AC ids proven, and how: test or tried in the app>
- Not tested: <what and why, or none>
-->
