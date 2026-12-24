# Gate receipts

## verify — pass
- When: 2026-12-24T17:01:05Z · Reviewer: same-session · Model: claude-opus-5-6
- Fingerprint: 8d2387816d59a151 · Commit: 45665a9
- Evidence: AC1 to AC4: `npm test` passes with npm 11.6.2 and 12.2.3. 18 of the new cases failed on the old guard. The installed hook was checked in a fresh project.

## secure — pass
- When: 2026-12-24T17:01:05Z · Reviewer: same-session · Model: claude-opus-5-6
- Fingerprint: 8d2387816d59a151 · Commit: 45665a9
- Evidence: AB1 to AB4: unit tests. Guard compared with real bash and zsh on 14,000 unique random scripts, using a fake `git` that only logs: 6,557 force-pushes, 0 missed; 6,443 normal pushes, all noticed, 1 blocked by the strict fallback. `scan` clean. No dependency added. Known limits: variables, aliases, brace expansion and script files.

## review — pass
- When: 2026-12-24T17:01:05Z · Reviewer: same-session · Model: claude-opus-5-6
- Fingerprint: 8d2387816d59a151 · Commit: 45665a9
- Evidence: Diff reread line by line. F-01 to F-03 found and fixed with tests. F-04 is older and stays open (P3). Same session as the author, so not an independent review.
