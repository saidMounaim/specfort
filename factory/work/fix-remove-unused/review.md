
## verify — pass
- When: 2026-12-24 · Reviewer: same-session · Model: claude-opus-5-6
- Fingerprint: 66a27fe30462c3df · Commit: 4f1e963
- Commands: `npm test` 285 pass, 0 fail. `scan` clean.
- AC1: package and installer tests; the packed file has no test, a fresh install has only `scripts/factory.mjs`.
- AC2, AC3, AB1, SR1: installer tests, and real updates from the published 1.5.2: with the old CI step the test file is kept and the step is named; after deleting the step the next update removes the file.
- AC4, AC5, AB2, SR2: installer test with each guard missing, crashing and allowing everything, and the shell and file guards blocking everything. `doctor` sends the samples as text on stdin only.
- AC6: test on the starter workflow and on `ci`. AC8: installer test and the real updates. AC9: docs test, and an edited `AGENTS.md` in the real updates.
- AC7, SR3: read `test.yml`: pull requests and pushes to `main`, `contents: read`, no secrets. `publish.yml` is unchanged.
- Target: `doctor` takes 0.2 s in a new project.
- Not tested: `test.yml` on GitHub (it runs after a push), Windows, a live Claude Code or Codex session.

## secure — pass
- When: 2026-12-24 · Reviewer: same-session · Model: claude-opus-5-6
- Fingerprint: 66a27fe30462c3df · Commit: 4f1e963
- Tools: `scan` clean. No dependency added. No audit or SAST command configured.
- Checked: what `update` may delete (one fixed path, only with the hash we installed), `doctor` (a fixed list of guards, no shell, 10 s limit, a guard that hangs counts as broken), `test.yml` permissions. No guard rule changed.
- Known limit: `update` looks for the old CI step in `.github/workflows/` only. Another CI system that runs the self-tests needs its step deleted by hand.
