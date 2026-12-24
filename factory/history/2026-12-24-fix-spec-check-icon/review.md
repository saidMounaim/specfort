# Gate receipts

## verify — pass
- Fingerprint: a6af0f844434efa2 · Commit: fd2e783
- When: 2026-12-24T14:01:47Z · Reviewer: same-session · Model: claude-opus-5-6
- Evidence: AC1: no em dash in `site/`, `README.md` or `package.json`. AC2: ids, links and code blocks same as main, and the docs differ only in punctuation. UI2: links use `?v=3`.
- Tests: 82/83 on the branch. The one failure is caused by this item's presence, not its code (F-01); that test passes without it. To be confirmed 83/83 on main after archiving.

## ui — pass
- Fingerprint: a6af0f844434efa2 · Commit: fd2e783
- When: 2026-12-24T14:01:47Z · Reviewer: same-session · Model: claude-opus-5-6
- Evidence: 11/12. UI1 viewed at 16, 32, 96 and 90 px on white and dark. Held back: the second line and the check sit close together at 16 px.

## secure — pass
- Fingerprint: a6af0f844434efa2 · Commit: fd2e783
- When: 2026-12-24T14:01:47Z · Reviewer: same-session · Model: claude-opus-5-6
- Evidence: AB1: no script, handler or link in the SVG. `scan` clean. No dependency changed; `package.json` differs only in its description.
