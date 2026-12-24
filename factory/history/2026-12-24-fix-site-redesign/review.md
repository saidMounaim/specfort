# Gate receipts

Each gate appends one receipt. A receipt is valid only for the diff fingerprint
it records; `node scripts/factory.mjs gate <slug>` marks it stale when the
branch changes after it.

## verify — pass
- Fingerprint: af146410d4316a32 · Commit: 6e56d2e
- When: 2026-12-24T13:29:25Z · Reviewer: same-session · Model: claude-opus-5-6
- Evidence: `npm test` 83/83 (see F-02); browser scripts in Chrome against a local server.
  - AC1: link-target ids kept; no broken local links; landing links to docs resolve. AC2: 18/18 code blocks, 8/8 tables and all prose identical to main.
  - AC3: the old "1.0.0" init output is gone and no init output is shown now; scheduler, board and lint text was captured from 1.5.0.
  - AC4: in a frame with scripts disabled, all sections and tables show and no dead buttons.
  - UI1, UI2: full run observed; pause freezes a move part way; off-screen pauses. Hidden tab uses the same code path, not observed separately. UI3: nothing changes in 4 s, pause button hidden.
  - UI4 to UI6: Cmd+K, Ctrl+K, `/`, arrows, Enter, Esc, focus return, no-results text. UI7: 18/18 sections marked correctly.
  - UI8: no page overflow at 320, 375, 768, 900, 1061, 1440. UI9: every text node 4.66:1 or better in both themes; gates 3.37:1 or better (wordmark: F-01).
  - AB1: shown as text, no element created. AB2: no script ran. AB3: junk theme replaced by a valid one.

## ui — pass
- Fingerprint: af146410d4316a32 · Commit: 6e56d2e
- When: 2026-12-24T13:29:25Z · Reviewer: same-session · Model: claude-opus-5-6
- Score: 11/12. Held back: hierarchy on phones, where the diagram starts below the first screen's fold.
- Evidence: viewed at 375, 768 and 1440 across light and dark; `ui-lint` clean. Lighthouse accessibility 96 to 97, the remaining flag being the wordmark (F-01).

## secure — pass
- Fingerprint: af146410d4316a32 · Commit: 6e56d2e
- When: 2026-12-24T13:29:25Z · Reviewer: same-session · Model: claude-opus-5-6
- SR1: no innerHTML, outerHTML, insertAdjacentHTML, document.write or eval in `site/`. SR2: only the site and Google Fonts were requested.
- `scan` clean. No dependency or manifest changed. AB1 to AB3 pass. No P0 or P1.

## verify — pass
- Fingerprint: a8398d3ed33a58dc · Commit: 20c93b1
- When: 2026-12-24T13:38:38Z · Reviewer: same-session · Model: claude-opus-5-6
- Evidence: delta 6e56d2e..HEAD (icon files and their links only): `npm test` 83/83; both icons load; AC5 viewed at 16, 32 and 180 px. Earlier evidence stands: no other page code changed.

## ui — pass
- Fingerprint: a8398d3ed33a58dc · Commit: 20c93b1
- When: 2026-12-24T13:38:38Z · Reviewer: same-session · Model: claude-opus-5-6
- Evidence: delta. 11/12, unchanged. Mark checked on white, grey and dark tab colors.

## secure — pass
- Fingerprint: a8398d3ed33a58dc · Commit: 20c93b1
- When: 2026-12-24T13:38:38Z · Reviewer: same-session · Model: claude-opus-5-6
- Evidence: delta. `scan` clean. The SVG has no script, link or external reference; the PNG was rendered from it.
