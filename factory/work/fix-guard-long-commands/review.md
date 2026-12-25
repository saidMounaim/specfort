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

## verify — pass
- When: 2026-12-24 · Reviewer: same-session · Model: claude-opus-5-6
- Fingerprint: 231389c70900ce81 · Commit: 202f001
- Commands: `npm test` 309 pass, 0 fail. `scan` clean.
- AC1 to AC3, AB1, AB2: "guard-bash: length limit" tests, at exactly 65,536 and 65,537 characters, in both tools' formats.
- AC4, AB3, SR3: "long commands are checked quickly" and the length limit tests. They took 12 to 14 s on the old guard.
- Target: the table in the spec measured again. Long paths at 32,000 and 64,000 characters: 0.06 and 0.08 s; ending in `*`: 0.12 and 0.20 s; "mvn": 0.18 and 0.55 s; all of them at 200,000: blocked in 0.04 s.
- SR1: old and new guard on 1,644 commands (826 real ones from this project's sessions), in both tools' formats: no weaker and no stricter answer. The three over-limit "ask" cases now block.
- SR2: "the guard file check finds the same as testing every ending of a path", and 1.2 million generated comparisons with the prototype of the same pattern.
- Not tested: a live Claude Code or Codex session, Windows.

## secure — pass
- When: 2026-12-24 · Reviewer: same-session · Model: claude-opus-5-6
- Fingerprint: 231389c70900ce81 · Commit: 202f001
- Tools: `scan` clean. No dependency added. No audit or SAST command configured.
- Tried: 384 texts just under the limit, each repeating a word the rules look for, plain and in three kinds of quotes. None crashed the guard; the slowest took 1.8 s.
- Found and repaired: F-01 (P1). Open: F-02 (P3).
- For the fresh review: look first at `GUARDRAIL_END` in lib.mjs and the two rules split into `inOrder` in guard-bash.mjs.

## review — changes-requested
- When: 2026-12-24 · Reviewer: fresh-session · Model: claude-opus-5-6
- Fingerprint: 231389c70900ce81 · Commit: 10a6e3d
- Good: the limit comes before every other check, and AC1 to AC3 hold. The path check and both split rules gave the same answers as the old code on 1.5 million generated texts or paths each (F-01 confirmed). The new limit and speed tests fail on the old hooks.
- Risky: F-03 (P1), a 16,000 character `rm` option still hangs the guard for over a minute, so the goal and SR3 are not met.
- Watch: the secure check repeated whole words with spaces. Letters repeated inside one option found F-03. A search of 30,775 generated texts of about 4,000 characters over all `NEVER` and `ASK` rules found no other rule above 60 ms.
- Commands: `npm test` 309 pass, 0 fail. `scan` clean.

## verify — pass
- When: 2026-12-24 · Reviewer: same-session · Model: claude-opus-5-6
- Fingerprint: 48a29255bd121bed · Commit: de1608e
- Commands: `npm test` 315 pass, 0 fail. `scan` clean.
- AC1, AC2: tried at 65,537 characters in both tools' formats: blocked in about 0.04 s, the message gives the limit and both ways out, and does not repeat the command. Test: "a longer command is blocked in both tools, with a way out and without repeating it".
- AC3: at exactly 65,536 characters a harmless command is allowed in both formats. Test: "padding does not turn a block into a question, and all rules hold up to the limit".
- AC4 and target: the spec's table measured again at 32,000 and 64,000 characters. Long paths: 0.08 and 0.11 s; ending in `*`: 0.19 and 0.26 s; "mvn": 0.17 and 0.56 s; heredoc: 0.05 and 0.06 s. All at 200,000: blocked in about 0.04 s. Test: "long commands are checked quickly".
- AB1: padded force-push and `.env` read blocked in both formats. AB2: a list that is over the limit only when joined is blocked. AB3: a guard file after 19 `cd`s and long paths (63,568 characters): ask in Claude Code, block in Codex, about 0.1 s. Tests: the "length limit" group.
- SR1: old and new guard on 1,964 commands (849 real ones from this project's sessions, the rest texts from the test file), in both formats: 0 different answers.
- SR2: "the guard file check finds the same as testing every ending of a path", and 1.5 million generated paths with the old `lib.mjs`: 0 different answers.
- SR3: F-03 confirmed fixed. 64,000 characters of "rf" in one `rm` option: 0.06 s; the padded `.env` read is blocked in 0.04 s. The rule gives the same answer as the old one on 2 million generated texts. F-04 confirmed.
- Bad input: an empty command, a number and a list with a number in it are blocked.
- Not tested: a live Claude Code or Codex session (the hook was run directly with their event format), Windows.

## secure — pass
- When: 2026-12-25 · Reviewer: same-session · Model: claude-opus-5-6 · Scope: delta (10a6e3d..de1608e), with a new search for slow input over the whole guard
- Fingerprint: 48a29255bd121bed · Commit: de1608e
- Tools: `scan` clean. No manifest or lockfile changed. No audit or SAST command configured.
- F-03 confirmed: the new `rm` rule has no search inside another, gives the same answer as the old one on 2 million generated texts, and has a speed test and `rm` cases. F-04 confirmed.
- Tried at the limit: about 50 texts made for the parts that are not patterns (nested quotes and substitutions, heredocs, 49 real folders with `git -C`, `cd` and `env -C`, commits in many folders, patches). The slowest took 0.8 s. None crashed the guard.
- Tried at the limit: 15,047 random texts, with and without spaces between the parts. All were answered, no crash. The slowest, run alone: 2.2 s (F-02).
- Input and output: a command that is not text is blocked; the limit message does not repeat the command. No secrets, network or new file access in the change.
- Open: F-02 (P3), now with the higher number.

## review — changes-requested
- When: 2026-12-25 · Reviewer: fresh-session · Model: claude-opus-5-6
- Fingerprint: 48a29255bd121bed · Commit: de1608e
- Good: the limit comes before every other check. F-01, F-03 and F-04 confirmed. Old and new rules gave the same answer on 1.5 million generated texts (208,429 matches), and the old and new path check on 1 million paths (455,513 guard files).
- Risky: F-05 (P1), repeated `git -C` in many folders holds the guard for 26 s, and 141 s with deep folders, so the goal and SR3 are not met.
- Watch: F-05 is in a loop that reads the disk, not in a pattern, so a search over the rules alone cannot find it. After the repair, time the loops in `look`, `lookAtGit` and `gitIn` with many real, deep folders. F-02 measured again: 2.3 s.
- Commands: `npm test` 315 pass, 0 fail. `scan` clean.

## verify — pass
- When: 2026-12-25 · Reviewer: same-session · Model: claude-opus-5-6
- Fingerprint: 053bfe17a82ccbeb · Commit: e240199
- Commands: `npm test` 316 pass, 0 fail (run on this code just before the commit). `scan` clean.
- AC1, AC2: at 65,537 characters blocked in both tools' formats in 0.04 s; the message gives the limit and both ways out, and does not repeat the command. Test: "a longer command is blocked in both tools, with a way out and without repeating it".
- AC3: at 65,536 characters a harmless command is allowed in both formats, and a padded `.env` read is blocked by its own rule. Test: "padding does not turn a block into a question, and all rules hold up to the limit".
- AC4 and target: the spec's table at 32,000 and 64,000 characters. Long paths: 0.07 and 0.12 s; ending in `*`: 0.18 and 0.25 s; "mvn": 0.19 and 0.59 s; heredoc: 0.04 and 0.06 s. All at 200,000: blocked in 0.04 s. Test: "long commands are checked quickly".
- AB1: padded force-push and `.env` read blocked in both formats. AB2: a list over the limit only when joined is blocked. AB3 (63,568 characters): ask in Claude Code, block in Codex, about 0.1 s. Tests: the "length limit" group.
- SR1: old and new guard on 1,994 commands (874 real ones from this project's sessions, the rest texts from the test file), in both formats: 0 different answers.
- SR2: "the guard file check finds the same as testing every ending of a path"; 1 million generated paths with the old `lib.mjs` in the review before this, and that file has not changed since: 0 different answers.
- SR3: F-05 confirmed fixed. At the limit, after 46 folders 40 levels deep: 0.5 s for the repeated text, 1.0 s with different names, 1.9 s for `env -C` with different names. F-03 still fixed: 0.04 s.
- Bad input: an empty command, a number, null, an object and a list with a number in it are blocked.
- Not tested: a live Claude Code or Codex session (the hook was run directly with their event format), Windows, folders on a slow or network disk.

## secure — fail
- When: 2026-12-25 · Reviewer: same-session · Model: claude-opus-5-6 · Scope: delta (de1608e..e240199), with a new search for slow loops that read the disk
- Fingerprint: 053bfe17a82ccbeb · Commit: e240199
- Tools: `scan` clean. No manifest or lockfile changed. No audit or SAST command configured.
- Found: F-06 (P1), different folder names in deep, linked folders hold the guard for 117 s. The F-05 repair stops only the same name.
- Clean: the F-05 set cannot hide a folder, because folders are only added while the command is read. Many commits in deep folders, and long npm, gh and yarn chains, take under 0.1 s. No secrets, network or new file access in the change.
- Open: F-06 (P1), F-02 (P3).
- Outside this item: `.claude/settings.json` could set `"onFailure": "block"` on the guard hooks, so that a guard that runs out of time blocks. The docs say this needs Claude Code 2.1.295 or later. That file is not in `touches`.

## verify — pass
- When: 2026-12-25 · Reviewer: same-session · Model: claude-opus-5-6
- Fingerprint: 7144b7d1dbaba6ff · Commit: 39e2c5b
- Commands: `npm test` 317 pass, 0 fail (run on this code just before the commit). `scan` clean.
- AC1, AC2: at 65,537 characters blocked in both tools' formats in 0.03 s; the message gives the limit and both ways out, and does not repeat the command. Test: "a longer command is blocked in both tools, with a way out and without repeating it".
- AC3: at 65,536 characters a harmless command is allowed in both formats, and a padded `.env` read is blocked by its own rule. Test: "padding does not turn a block into a question, and all rules hold up to the limit".
- AC4 and target: the spec's table at 32,000 and 64,000 characters. Long paths: 0.07 and 0.09 s; ending in `*`: 0.17 and 0.23 s; "mvn": 0.16 and 0.55 s; heredoc: 0.05 and 0.05 s. All at 200,000: blocked in under 0.04 s. Test: "long commands are checked quickly".
- AB1: padded force-push and `.env` read blocked in both formats. AB2: a list over the limit only when joined is blocked. AB3 (63,568 characters): ask in Claude Code, block in Codex, 0.09 s. Tests: the "length limit" group.
- SR1: old and new guard on 2,018 commands (892 real ones from this project's sessions, the rest texts from the test file), in both formats: 0 different answers. By design, a commit after more than 2,000 folder lookups now asks: stricter, not weaker.
- SR2: "the guard file check finds the same as testing every ending of a path". `lib.mjs` has not changed since the review compared 1 million paths.
- SR3: F-06 confirmed fixed: 0.7 to 1.0 s in linked folders at the limit, 117 s before. F-05 texts: under 0.4 s, timed on this code before the commit. F-03: 0.04 s. Slowest text for the folder lookups: thousands of commits through one link, 1.2 to 1.4 s.
- Bad input: an empty command, a number, null, an object and a list with a number in it are blocked.
- Not tested: a live Claude Code or Codex session (the hook was run directly with their event format), Windows, folders on a slow or network disk.

## secure — fail
- When: 2026-12-25 · Reviewer: same-session · Model: claude-opus-5-6 · Scope: delta (e240199..39e2c5b), with a new search for reads that can wait without end
- Fingerprint: 7144b7d1dbaba6ff · Commit: 39e2c5b
- Tools: `scan` clean. No manifest or lockfile changed. No audit or SAST command configured.
- F-06 confirmed: past the cap the folder counts as unknown, and every commit then asks, so the cap cannot hide a commit to the default branch.
- Found: F-07 (P1), a named pipe as `factory/config.json` or as a repository's `HEAD` leaves the guard without an answer.
- Clean: no secrets, network or new file access in the change.
- Open: F-07 (P1), F-02 (P3).
- Outside this item: `activeItem` in lib.mjs reads `spec.md` the same way for `guard-files` (seen in the code, not tried). `"onFailure": "block"` on the hooks in `.claude/settings.json` would block whenever a guard runs out of time.

## verify — pass
- When: 2026-12-25 · Reviewer: same-session · Model: claude-opus-5-6
- Fingerprint: 4add3f957346d86f · Commit: 95654d4
- Commands: `npm test` 318 pass, 0 fail (run on this code just before the commit). `scan` clean.
- AC1, AC2: at 65,537 characters blocked in both tools' formats in 0.04 s; the message gives the limit and both ways out, and does not repeat the command. Test: "a longer command is blocked in both tools, with a way out and without repeating it".
- AC3: at 65,536 characters a harmless command is allowed in both formats, and a padded `.env` read is blocked by its own rule. Test: "padding does not turn a block into a question, and all rules hold up to the limit".
- AC4 and target: the spec's table at 32,000 and 64,000 characters. Long paths: 0.07 and 0.09 s; ending in `*`: 0.17 and 0.23 s; "mvn": 0.16 and 0.53 s; heredoc: 0.04 and 0.05 s. All at 200,000: blocked in under 0.04 s. Test: "long commands are checked quickly".
- AB1: padded force-push and `.env` read blocked in both formats. AB2: a list over the limit only when joined is blocked. AB3 (63,568 characters): ask in Claude Code, block in Codex, 0.09 s. Tests: the "length limit" group.
- SR1: old and new guard on 2,048 commands (908 real ones from this project's sessions, the rest texts from the test file), in both formats: 0 different answers. Old and new `NEVER` and `ASK` rules on 1.5 million generated texts (209,145 matches): 0 different. By design stricter: a commit asks after more than 2,000 folder lookups, or when `git` takes over 3 s.
- SR2: "the guard file check finds the same as testing every ending of a path", and 1 million generated paths with the old `lib.mjs`: 0 different answers.
- SR3: F-03: 0.04 s. F-06: 0.7 s. F-05 texts: under 0.4 s, timed on this code before the commit. Thousands of commits through one link: 1.1 s.
- F-07 confirmed fixed: with a pipe as `factory/config.json`, `cat .env` is blocked in 0.03 s; with a pipe as `HEAD`, the commit asks after 3.0 s, and no `git` process stays behind. Test: "a named pipe in place of a file does not make the guard wait".
- Bad input: an empty command, a number, null, an object and a list with a number in it are blocked.
- Not tested: a live Claude Code or Codex session (the hook was run directly with their event format), Windows, folders on a slow or network disk.

## secure — pass
- When: 2026-12-25 · Reviewer: same-session · Model: claude-opus-5-6 · Scope: delta (39e2c5b..95654d4), with a new random search over the whole guard
- Fingerprint: 4add3f957346d86f · Commit: 95654d4
- Tools: `scan` clean. No manifest or lockfile changed. No audit or SAST command configured.
- F-07 confirmed. `cat .env` is blocked in under 0.05 s, in both formats, with `factory/config.json` as a link to a pipe, a link to /dev/zero, a folder, a 3 GB file, 900,000 nested brackets, `null`, or an object as branch name. A commit asks after about 3 s when `.git/config`, an included config or `packed-refs` is a pipe. No `git` process stays behind.
- A repository whose `.git` is itself a pipe: the commit is allowed, and git fails there, so nothing is committed.
- Random search: 5,977 texts at the length limit, built from the words and signs the guard looks for. All were answered, no crash. The slowest took 3.4 s with 8 guards running at once, all of them "cp " repeated (F-02).
- Clean: no secrets, no network, no new files read. After the 3 s are used up, every further `git` call times out at once and the guard asks.
- Open: F-02 (P3).
- Outside this item: `activeItem` in lib.mjs reads `spec.md` without the check for a normal file (used by `guard-files`, not tried). `"onFailure": "block"` on the hooks in `.claude/settings.json` would block whenever a guard runs out of time.
- For the fresh review: look first at `gitIn` and the `git` time limit in guard-bash.mjs, and `defaultBranch` in lib.mjs. The repairs of F-05 to F-07 were written and checked in one session.

## review — changes-requested
- When: 2026-12-25 · Reviewer: fresh-session · Model: claude-opus-5-6
- Fingerprint: 4add3f957346d86f · Commit: 95654d4
- Good: the limit comes before every other check. Old and new rules gave the same answer on 1 million generated texts (312,847 matches), and the old and new path check on 1 million paths (464,631 guard files). The tests for F-05, F-06 and F-07 fail on the code before each repair and pass now.
- Risky: F-08 (P1), many planted `factory/config.json` files above the session's folder hold the guard for 24.8 s with 8,105 characters, so the goal and SR3 are not met.
- Watch: F-05 to F-08 are all loops or reads that depend on the disk, not on the length. After the repair, look for any other count taken from the disk without a limit. Also timed: thousands of commits through a chain of links 0.9 s; 400 roots with a config of 1 MB each 2.9 s, bounded by the path length and the size check; "cat " with many `.env.x!` 1.8 s (F-02).
- Commands: `npm test` 318 pass, 0 fail. `scan` clean.

## verify — pass
- When: 2026-12-25 · Reviewer: same-session · Model: claude-opus-5-6
- Fingerprint: ea5819d11afab37b · Commit: 9e3404b
- Commands: `npm test` 319 pass, 0 fail (run on this code just before the commit). `scan` clean (same).
- AC1, AC2: at 65,537 characters blocked in both tools' formats in 0.04 s; the message gives the limit and both ways out, and does not repeat the command. Test: "a longer command is blocked in both tools, with a way out and without repeating it".
- AC3: at 65,536 characters a harmless command is allowed in both formats, and a padded `.env` read is blocked by its own rule. Test: "padding does not turn a block into a question, and all rules hold up to the limit".
- AC4 and target: the spec's table at 32,000 and 64,000 characters. Long paths: 0.07 and 0.09 s; ending in `*`: 0.17 and 0.24 s; "mvn": 0.16 and 0.54 s; heredoc: 0.04 and 0.05 s. All at 200,000: blocked in at most 0.06 s. Test: "long commands are checked quickly".
- AB1: padded force-push and `.env` read blocked in both formats. AB2: a list over the limit only when joined is blocked. AB3: ask in Claude Code, block in Codex, 0.09 s. Tests: the "length limit" group.
- SR1: old and new guard on 2,087 commands (941 real ones from this project's sessions, the rest texts from the test file), in both formats: 0 different answers. Old and new `NEVER` and `ASK` rules on 1 million generated texts (312,424 matches): 0 different. By design stricter: more than 10 million letters of paths to check, more than 2,000 folder lookups before a commit, or `git` over 3 s now ask.
- SR2: "the guard file check finds the same as testing every ending of a path", and 1 million generated paths with the old `lib.mjs` (463,403 guard files): 0 different answers.
- SR3: F-03 text 0.04 s. F-05, F-06 and F-07: their tests pass, and each fails on the code before its repair.
- F-08 confirmed fixed: 100 planted roots and 2,000 names are answered in 0.04 s (ask, Codex block), 24.8 s before; a plain `rm a b c` there is still allowed. Just under the new cap the slowest took 0.31 s. Test: "many planted factory/config.json files above the session do not slow the guard".
- Bad input: an empty command, a number, null, an object and a list with a number in it are blocked.
- Not tested: a live Claude Code or Codex session (the hook was run directly with their event format), Windows, folders on a slow or network disk.

## secure — pass
- When: 2026-12-25 · Reviewer: same-session · Model: claude-opus-5-6 · Scope: delta (95654d4..9e3404b), with a new search for work that grows with files on disk
- Fingerprint: ea5819d11afab37b · Commit: 9e3404b
- Tools: `scan` clean (run on this code in the build). No manifest or lockfile changed. No audit or SAST command configured.
- F-08 confirmed. The cap counts the letters of names and folders for every root, so neither many names, many folders, many roots nor long paths get past it. Just under it the slowest took 0.31 s.
- The cap cannot weaken an answer: it comes after every rule that blocks, and it asks (Codex: blocks). Tried over the cap: a force-push and `rm .env` are still blocked, and a guard file hidden among 9,000 names asks.
- With 100 planted roots, answered in at most 0.12 s: brace choices, long letter sets, a patch that deletes 2,500 files, `find … -delete` with 9,000 names.
- Found: F-09 (P3), 400 planted config files of almost 1 MB hold every answer for up to 10.6 s. The 2.9 s in the review before this came from a cheaper file content.
- Clean: no secrets, no network, no new files read in the change.
- Open: F-02 (P3), F-09 (P3).
- For the fresh review: look first at the `letters` cap in guard-bash.mjs, and check whether P3 is right for F-09. F-08 was repaired and checked in one session.

## review — changes-requested
- When: 2026-12-25 · Reviewer: fresh-session · Model: claude-opus-5-6
- Fingerprint: ea5819d11afab37b · Commit: 9e3404b
- Good: F-08 confirmed. 100 planted roots and 2,000 names are answered in 0.04 s, and the code before it gives no answer in 15 s. Over the new cap a force-push and a `.env` read are still blocked, and a guard file still asks. P3 is right for F-09.
- Risky: F-10 (P1), a question longer than 65,536 bytes is cut off and exits with 0, so Claude Code goes ahead without it. An ordinary heredoc of 48,041 characters is enough. AC3 and AB3 are not met for such commands.
- Watch: the tests look for `"ask"` in the output and do not parse it, so they cannot see F-10; earlier "ask" results near the limit need a second look. Also found: F-11 (P2), F-12 (P3). Open from before: F-02 (P3), F-09 (P3).
- Commands: `npm test` 319 pass, 0 fail. `scan` clean. 33 repeated texts at the limit timed, the slowest 2.1 s (F-02).
- Not tested: a live Claude Code or Codex session, Windows, Linux.

## verify — pass
- When: 2026-12-25 · Reviewer: same-session · Model: claude-opus-5-6
- Fingerprint: d909f490f52aaedb · Commit: 9070669
- Commands: `npm test` 320 pass, 0 fail, and `scan` clean (both run on this code just before the commit). The repository has no `factory/stack.json`; `npm test` is the command from the spec's test plan.
- AC1, AC2: at 65,537 characters blocked in both tools' formats in 0.03 s; the message gives the limit and both ways out, and does not repeat the command. Test: "a longer command is blocked in both tools, with a way out and without repeating it".
- AC3: at 65,536 characters a harmless command is allowed, a padded `.env` read is blocked, and a padded push now asks with complete JSON (Codex: blocks). Tests: "padding does not turn a block into a question, and all rules hold up to the limit", "a question about a long command arrives whole, whatever the padding".
- AC4 and target: the spec's table at 32,000 and 64,000 characters. Long paths: 0.06 and 0.09 s; ending in `*`: 0.16 and 0.23 s; "mvn": 0.15 and 0.50 s; heredoc: 0.04 and 0.04 s. All at 200,000: blocked in at most 0.05 s. Test: "long commands are checked quickly".
- AB1: padded force-push and `.env` read blocked in both formats. AB2: a list over the limit only when joined is blocked. AB3 (63,022 characters): ask with complete JSON in Claude Code, block in Codex, 0.09 s. Tests: the "length limit" group.
- SR1: old and new guard on 1,594 commands (970 real ones from this project's sessions, the rest texts from the test file), in both formats, with the answers parsed: 0 different. `guard-bash.mjs` has not changed since the review compared its rules. By design stricter: as in the verify receipt for 9e3404b.
- SR2: "the guard file check finds the same as testing every ending of a path", and 1 million generated paths with the old `lib.mjs` (471,927 guard files): 0 different.
- SR3: F-03 text 0.03 s; F-08 text 0.04 s, and with 400 roots 0.08 s. The tests for F-05 to F-07 pass.
- F-10 confirmed fixed: all padded commands from the finding ask with valid JSON of at most 20,664 bytes, and Codex blocks. Its test, and two older ones that now parse the answer, failed on the code before.
- F-11 confirmed fixed: 0.04 s, 6.8 s before. With only the old patch pattern put back, "long commands are checked quickly" fails.
- Bad input: an empty command, a number, null, an object and a list with a number in it are blocked.
- Open: F-02, F-09, F-12 (all P3).
- Not tested: a live Claude Code or Codex session (the hook was run directly with their event format; that Claude Code runs a command after broken JSON comes from its docs), Windows, Linux, folders on a slow or network disk.

## secure — pass
- When: 2026-12-25 · Reviewer: same-session · Model: claude-opus-5-6 · Scope: delta (9e3404b..9070669), with a new search for ways the guard can end without an answer
- Fingerprint: d909f490f52aaedb · Commit: 9070669
- Tools: `scan` clean. No manifest or lockfile changed. No audit or SAST command configured.
- F-10 confirmed. The longest answer for a padded push is 20,669 bytes, and it arrives whole with a slow reader, also when the pipe does not wait. A full pipe that does not wait, or a reader that is gone: exit 2, so the command is blocked. `ask` is the only place in the hooks that writes to stdout.
- F-11 confirmed: the new pattern has no search inside another. `guard-files` uses the same function: `.env` in quotes, with a Windows line end, with a special space, or after a blank name is blocked; a patch with only blank names is blocked; 5,000 guard files ask in 0.10 s.
- Tried at the limit: 15 more texts (open substitutions, brackets, quotes, heredocs, letter sets, patches with blank names or lines, NUL characters). All answered in at most 0.07 s with at most 88 MB, no crash. A command of 30 million characters is blocked in 0.12 s with 193 MB.
- Found: F-13 (P3), a very long file name can push the explanation out of the question.
- Clean: no secrets, no network, no new files read in the change.
- Open: F-02, F-09, F-12, F-13 (all P3).
- Outside this item: `"onFailure": "block"` on the hooks in `.claude/settings.json` would also block after broken JSON or a hook that runs out of time (Claude Code 2.1.295 or later).
- For the fresh review: look first at `ask` and `patchFiles` in lib.mjs. F-10 and F-11 were found, repaired and checked in one session.

## review — pass
- When: 2026-12-25 · Reviewer: fresh-session · Model: claude-opus-5-6
- Fingerprint: d909f490f52aaedb · Commit: 9070669
- Good: F-10 and F-11 confirmed: the padded texts gave broken JSON on 9e3404b and now ask (Codex: block) in about 0.04 s, and the patch line takes 0.04 s instead of 6.2 s. The guard on `main` and this one gave the same answer on 2,500 generated commands. The new tests fail on the older hooks.
- Risky: nothing that blocks. 3,000 random repeated texts at the limit were all answered, with valid JSON; the slowest was "cp " repeated, 2.5 s with 6 guards running at once (F-02). Commits through a chain of 28 links in a deep folder: 1.1 s.
- Watch: F-02, F-09, F-12 and F-13 stay open (all P3). F-02 is above the 1 s that the spec aims for, but that text is not in the spec's table.
- Commands: `npm test` 320 pass, 0 fail. `scan` clean.
- Not tested: a live Claude Code or Codex session, Windows, Linux.
