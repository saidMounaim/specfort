# Gate receipts

## verify — pass
- When: 2026-12-24T14:44:57Z · Reviewer: same-session · Model: claude-opus-5-6
- Fingerprint: ecacb9fe6f7ac0e0 · Commit: 925d027
- Evidence: AC1: `npm test` passes with npm 11.6.2 and 12.2.3. AC2: with the `factory/history` exclusion removed in a copy, the test fails.

## secure — pass
- When: 2026-12-24T14:44:57Z · Reviewer: same-session · Model: claude-opus-5-6
- Fingerprint: ecacb9fe6f7ac0e0 · Commit: 925d027
- Evidence: SR1 holds through AC2. `scan` clean. One line of test code, no dependency. No findings.
