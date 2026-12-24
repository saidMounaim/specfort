# Gate receipts

## verify — pass
- When: 2026-12-24T14:16:59Z · Reviewer: same-session · Model: claude-opus-5-6
- Fingerprint: 27d2350fc318ad8e · Commit: 015a8dd
- Evidence: `npm test` 91/91 with this item active. AC1 to AC3: receipt tests, five of which failed before the fix. AC4: packed file installed in a new project with its own plan, config, active item and history: `doctor` 87 passed, 0 failed. AC5: 55 files packed, only `_template` under `factory/work/`. AC6: `init` and `doctor` work from the packed file.

## secure — pass
- When: 2026-12-24T14:16:59Z · Reviewer: same-session · Model: claude-opus-5-6
- Fingerprint: 27d2350fc318ad8e · Commit: 015a8dd
- Evidence: AB1, AB2, AB4: unit tests. AB3: end-to-end, a missing and an outdated fingerprint are both refused. SR3: package test. `scan` clean. No dependency added. The new pattern has no nested repetition. No findings.
