# Gate receipts

## verify — pass
- When: 2026-12-24 · Reviewer: same-session · Model: claude-opus-5-6
- Fingerprint: 84d7d5898613eccc · Commit: c36b98b
- Evidence: `npm test` 236 pass on npm 11.6.2 and 12.2.3. AC1 to AC4, AC7, AB5: "gate" tests. AC5, AB1 to AB4: "guards in Codex" and "shell writes" tests. AC6, AC8: installer tests, and a real update from the published 1.5.2. AC9, AC10: "skills and docs" tests.
- Tried: the six audit problems on 1.5.2 (all allowed) and on this branch (all refused, a clean item passes). Both site pages in Chrome.
- Not tested: a live Codex session (hooks were run with the documented input format), Windows, a full feature built with the new skills.

## secure — pass
- When: 2026-12-24 · Reviewer: same-session · Model: claude-opus-5-6
- Fingerprint: 84d7d5898613eccc · Commit: c36b98b
- Evidence: `scan` clean, no new dependency. All earlier guard tests pass unchanged. Checked: event parsing, patch paths, shell writes, crash behavior, approval hash, installer merges.
- Known limits: scripts can still write anywhere, and an agent can record an approval itself (threat model, residual risk).

## review — changes-requested
- When: 2026-12-24 · Reviewer: fresh-session · Model: claude-opus-5-6
- Fingerprint: 84d7d5898613eccc · Commit: 6a49662
- Good: the gate now checks the real diff, uncommitted code and the approved spec, with end-to-end tests. `npm test` 236 pass, `scan` clean. The Codex docs confirm that "ask" does not stop a command there.
- Risky: F-02 (a user's own Codex skills are lost) and F-03 (AB3 is not met) block. F-04 to F-07 should be fixed or accepted.
- Watch: Codex guards after release, first in a live session, then in a project inside a larger repository.
- Not tested: a live Codex session, Windows, the site pages. This session had audited the repository before the review, but wrote none of this code.

## verify — pass
- When: 2026-12-24 · Reviewer: same-session · Model: claude-opus-5-6
- Fingerprint: ad97051a5be5816e · Commit: 3da385c
- Commands: `npm test` 270 pass, 0 fail. `scan` clean.
- AC1 to AC4, AC7, AB5: "gate" tests, and tried with the CLI in a new project (outside file, uncommitted file, widened fence, changed risk, no approval, same-session review: all refused; a clean item passes).
- AC5, AB1 to AB4, SR2, SR3: "guards in Codex", "guard-bash: shell writes" and "guard-files" tests. The wired commands were also run through `sh`, from the project and from subfolders.
- AC6, AC8: installer tests, `doctor` in a new project, and a real update from the published 1.5.2 (run at 2363ffa).
- AC9, AC10: "skills and docs" tests.
- SR1: the 145 tests that `main` selects with "guard" pass on the new guards. 1,096 commands given to both guards: none got a weaker answer, 187 a stricter one.
- Confirmed and closed: F-02 to F-08.
- Not tested: a live Codex session, Windows, a full feature built with the new skills. npm 11 and 12 were both run at 2363ffa; the last commit was run with the installed npm only.

## secure — pass
- When: 2026-12-24 · Reviewer: same-session · Model: claude-opus-5-6 · Scope: full guard and installer code, delta for the rest
- Fingerprint: ad97051a5be5816e · Commit: 3da385c
- Tools: `scan` clean. No dependency added, so there is nothing to audit. No SAST configured.
- Found and repaired: F-11 (P1), with a regression test.
- Checked and found clean: unreadable events, a broken config, guard start-up from any folder, patch and shell paths, what `sync` may delete, links that point outside a skill, slow input.
- Known limits: the residual risk in the threat model; F-09, F-10 and F-12 (P3) are open. The session that wrote the repairs also ran this check, so the fresh review should look at F-02 to F-11 first.

## review — changes-requested
- When: 2026-12-24 · Reviewer: fresh-session · Model: claude-opus-5-6 · Scope: full code diff, docs by search and extract
- Fingerprint: ad97051a5be5816e · Commit: 1aa39fd
- Evidence: `npm test` 270 pass, 0 fail. `scan` clean. Every gate line but review is ✓. `init`, `doctor`, `sync` and `update` tried in a new project. 45 command texts given to the guard, 15 of them through the wired Codex hook; none was run.
- Good: the gate checks the real diff, uncommitted code and the approval hash, with tests that build real worktrees. `sync` no longer deletes a user's own skills. The fixes for F-02 to F-08 and F-11 are in the code and have passing tests.
- Risky: F-13 (Codex can merge into `main` from a worktree) and F-14 (`npm install -D x` is not noticed) block. SR2 and AB1 are not met, although the receipts say so. F-15 and F-16 should be fixed or accepted.
- Watch: rules that exist only in `.claude/settings.json` do nothing in Codex. Any new one needs a hook rule too.
- Not tested: a live Codex session, Windows, the site pages in a browser, a real update from 1.5.2.

## verify — pass
- When: 2026-12-24 · Reviewer: same-session · Model: claude-opus-5-6
- Fingerprint: b7f244fc8d3d0ee3 · Commit: 02c2041
- Commands: `npm test` 275 pass, 0 fail (npm 11.6.2, run in the build on the same code). `scan` clean.
- AC1, AC2, AC3, AC4, AC7, AB5: "gate" tests, and each tried with the CLI in a new project: every bad case refused with its reason, a clean item and a fresh-session review pass.
- AC5, SR2, SR3, AB1 to AB4: "guards in Codex", "shell writes" and "default branch, dependencies, secrets, wildcards" tests. Also 58 new commands and 5 patches through the wired hook: 61 answered as expected, 2 rare forms missed (F-19, P3).
- AC6, AC8: installer tests, and a real update from the published 1.5.2: renamed and merged files replaced, an edited check and an own Codex skill kept, unread settings gone. `doctor` shows the Codex guards; its only ✗ is `/onboard` not run yet.
- AC9, AC10: "skills and docs" tests.
- SR1: the 145 tests that `main` selects with "guard" pass unchanged on the new guards. 1,099 commands given to the guards before and after the repair: none got a weaker answer.
- Confirmed and closed: F-13 to F-16.
- Not tested: a live Codex session (events were sent to the wired hook), Windows, npm 12 on this commit, the site pages in a browser, a full feature built with the new skills.

## secure — fail
- When: 2026-12-24 · Reviewer: same-session · Model: claude-opus-5-6 · Scope: delta, 3da385c..HEAD (guard-bash.mjs, lib.mjs, tests)
- Fingerprint: b7f244fc8d3d0ee3 · Commit: c270e65
- Tools: `scan` clean. No manifest or lockfile changed. No audit or SAST command configured.
- Found: F-20 (P1, the guard hangs on a short pattern) blocks. F-21 (P2) and F-22 (P3) were there before this repair.
- Confirmed: the fixes for F-13 to F-15 hold, F-16 works but brought F-20.
- Checked and found clean: unreadable events and a `cwd` of the wrong type (blocked), 200 KB of repeated folders, globs or nested text (under 0.2 s), linked folders, and what git runs in the folders a command names (only `rev-parse`, no hooks).
- Known limits: the residual risk in the threat model. The session that wrote the repair also ran this check.

## verify — pass
- When: 2026-12-24 · Reviewer: same-session · Model: claude-opus-5-6
- Fingerprint: f4a42b4f7f63b692 · Commit: deecb46
- Commands: `npm test` 277 pass, 0 fail (npm 11.6.2, run in the build on the same code). `scan` clean.
- AC1, AC2, AC3, AC4, AC7, AB5: "gate" tests, and each tried again with the CLI in a new project: every bad case refused with its reason, a clean item and a fresh-session review pass.
- AC5, SR2, SR3, AB1 to AB4: "guards in Codex", "shell writes" and "default branch, dependencies, secrets, wildcards" tests. Also 72 commands and 5 patches through the wired hook, 14 of them new: all answered as expected.
- F-20: the attack is answered in about 30 ms. The matcher was compared with bash on 12,000 random patterns: no guard file missed, 77 extra questions, the examples seen being letter ranges that ignore upper and lower case.
- AC6, AC8: installer tests, and a real update from the published 1.5.2 with an edited check and an own Codex skill named `review`: both kept, and the user is told. A second update changes nothing. `doctor` shows only `/onboard` missing.
- AC9, AC10: "skills and docs" tests.
- SR1: the 145 tests that `main` selects with "guard" pass unchanged. 1,172 commands given to the guards before and after this repair: none got a weaker answer.
- Confirmed and closed: F-19 to F-21.
- Not tested: a live Codex session (events were sent to the wired hook), Windows, npm 12 on this commit, the site pages in a browser, a full feature built with the new skills.

## secure — pass
- When: 2026-12-24 · Reviewer: same-session · Model: claude-opus-5-6 · Scope: delta, c270e65..HEAD (guard-bash.mjs, lib.mjs, tests)
- Fingerprint: f4a42b4f7f63b692 · Commit: a4c548f
- Tools: `scan` clean. No manifest or lockfile changed. No audit or SAST command configured.
- Confirmed: F-19 to F-21 hold. The F-20 attack is answered in about 30 ms, also with `cat .env` behind it.
- Checked and found clean: running into the pattern limit (the guard then asks), letter sets with `]`, `^` and `!`, `..` and double slashes in patterns, and a broken or wrongly typed `git.defaultBranch`.
- Open, not blocking: F-23 (P2, large crafted commands take seconds), F-24 (P3), and the older P3s F-09, F-10, F-12, F-17, F-18, F-22.
- Known limits: the residual risk in the threat model. The session that wrote the repairs also ran this check, so the fresh review should look at F-13 to F-23 first.

## review — changes-requested
- When: 2026-12-24 · Reviewer: fresh-session · Model: claude-opus-5-6 · Scope: CLI, installer and guard code, the main skills and templates; docs by search
- Fingerprint: f4a42b4f7f63b692 · Commit: b183cf3
- Evidence: `npm test` 277 pass, 0 fail. `scan` clean. Every gate line but review is ✓. 101 commands given to the guards of `main` and of this branch: none got a weaker answer. Commits, rebases and patches also sent through the wired Codex hook, in a scratch project. The guards received them as text only.
- Good: the forms of F-13, F-14, F-16 and F-19 that were tried again are stopped. The gate and the approval hash read correctly and have end-to-end tests. `sync` keeps a user's own skills.
- Risky: F-25 (one planted file turns off the guard for guard files, in both tools) and F-26 (Codex cannot commit when `$implement` starts in the main checkout) block. F-27 (P2) should be fixed or accepted, F-23 (P2) too.
- Watch: anything that looks for "the nearest" folder can be fooled by a planted copy: F-11 and F-25 are the same mistake. Test each skill's own commands against the guard, from the folder the skill starts in.
- Not tested: a live Codex session, Windows, npm 12, the site pages in a browser, a real update from 1.5.2, the speed limits of F-23.

## verify — pass
- When: 2026-12-24 · Reviewer: same-session · Model: claude-opus-5-6
- Fingerprint: d8dab8f51fd6ddcb · Commit: 53fae86
- Commands: `npm test` 280 pass, 0 fail (run in the build on the same code). `scan` clean.
- Tried: a new project made with `init`, with the CLI and every hook run exactly as wired, for Codex and Claude Code.
- AC1, AC2, AC3, AC7, AB5: "gate" tests, and tried: outside file, uncommitted file, wider fence, lower risk, changed goal, no approval and a same-session review all refused with the reason. A clean high-risk item passes.
- AC4: tried: needs, overlap, open question and `maxConcurrent` each refused with the reason.
- AC5, SR2, SR3, AB1 to AB4: "guards in Codex" and "shell writes" tests, and tried through the wired hooks: all as expected.
- AC6, AC8: installer tests. Tried: `init` keeps an own Codex hook and an own skill named `review`, `doctor` shows the Codex guards. A real update from the published 1.5.2 replaces the renamed and merged files, keeps an edited check and an own skill, and removes the unread settings.
- AC9, AC10: "skills and docs" tests.
- SR1: the 145 tests that `main` selects with "guard" pass unchanged. 718 commands from 3 folders, before and after this repair: none got a weaker answer. The user approved one exception (F-26, spec notes). F-29 goes slightly beyond it.
- F-26: a step commit from a session in the main checkout is allowed in both tools; it was really run and landed on the feature branch, with `main` unchanged.
- F-25: four planted files, then six guard files: Codex blocks and Claude Code asks for each.
- Confirmed and closed: F-23, F-25 to F-27. New: F-29 (P2).
- Not tested: a live Codex session (events were sent to the wired hook), Windows, npm 12 on this commit, the site pages in a browser, a full feature built with the new skills. The 9.4 s of F-23 was not reproduced; a similar command went from 0.9 s to 0.08 s.

## verify — pass
- When: 2026-12-24 · Reviewer: same-session · Model: claude-opus-5-6
- Fingerprint: 2c53f0e11f5c3d27 · Commit: f8172cc
- Commands: `npm test` 280 pass, 0 fail (run in the build on the same code). `scan` clean.
- Tried: a new project made with `init`, with the CLI and every hook run exactly as wired, for Codex and Claude Code: 68 checks, all as expected.
- AC1, AC2, AC3, AC4, AC7, AB5: "gate" tests, and each tried: every bad case refused with its reason, a clean high-risk item is "ready to ship".
- AC5, SR2, SR3, AB1 to AB4: "guards in Codex" and "shell writes" tests, and tried through the wired hooks.
- AC6, AC8: installer tests; `init` and `doctor` tried again. The real update from the published 1.5.2 was tried at 53fae86; since then only guard-bash.mjs and its test changed.
- AC9, AC10: "skills and docs" tests.
- SR1: the 145 tests that `main` selects with "guard" pass unchanged. 726 commands from 3 folders against the guards of b183cf3: none got a weaker answer. The user approved one exception (F-26, spec notes); F-30 is one rare form beyond it.
- F-29: its three forms and 19 other ways back to `main` are stopped in Codex, 1 is not (F-30). Four normal worktree commits are allowed, and one was really run: it landed on the feature branch, with `main` unchanged.
- Confirmed and closed: F-29. New: F-30 (P3).
- Not tested: a live Codex session (events were sent to the wired hook), Windows, npm 12 on this commit, the site pages in a browser, a full feature built with the new skills.

## secure — pass
- When: 2026-12-24 · Reviewer: same-session · Model: claude-opus-5-6 · Scope: delta, a4c548f..HEAD (guard-bash.mjs, guard-files.mjs, lib.mjs, tests)
- Fingerprint: 2c53f0e11f5c3d27 · Commit: 50853c5
- Tools: `scan` clean. No manifest or lockfile changed. No audit or SAST command configured.
- Confirmed: F-25 holds with planted `factory/config.json` and fake work items in six folders, also with the session inside `.claude` or `.codex`. F-26, F-27 and F-29 hold.
- Checked and found clean: a `cwd` or path of the wrong type, null bytes and very long folders (all blocked), `.codex/worktrees/..` and other spellings, 18 kinds of large input (under 0.3 s), and what git runs in the folders a command names (only `rev-parse`).
- Found: F-31 (P2, slow on crafted long paths, older than today's repairs). F-30 (P3) extended: the F-26 rule also lets through a few forms that a session inside a worktree could always use.
- Open, not blocking: F-31 (P2) and the P3s F-09, F-10, F-12, F-17, F-18, F-22, F-24, F-28, F-30.
- Known limits: the residual risk in the threat model. This session wrote the repairs and ran this check, so the fresh review should look at `startFolder`, `gitIn` and `findRoots` first.

## review — pass
- When: 2026-12-24 · Reviewer: fresh-session · Model: claude-opus-5-6 · Scope: guards, CLI and installer diff, main skills and templates read; README by diff, site docs by search
- Fingerprint: 2c53f0e11f5c3d27 · Commit: 40c5c6f
- Evidence: `npm test` 280 pass, 0 fail (npm 11.6.2). `scan` clean. In a new project: 79 command texts and 18 patches or bad events through the wired Codex hooks (no command was run), and the gate tried with the CLI (outside file, uncommitted file, moved file, four spec changes, same-session review: all refused).
- SR1: the 79 commands against the guard of `main`: 16 stricter, 5 weaker. Four are the exception the user approved (F-26), one is a rare form added to F-30.
- Good: the fixes for F-25, F-26, F-27 and F-29 hold, and their tests assert both the allowed and the stopped forms. The gate checks the real diff and the approved contract.
- Risky: F-31 (P2) is confirmed and open: 181 KB of crafted paths took 9 to 11 s, and the guard still stopped the command. The other open findings are P3. New: F-32 (P3).
- Watch: the guards in a first live Codex session after release. The shell guard now has many special cases, so each new one can open another; prefer listing rare forms as residual risk.
- Not tested: a live Codex session, Windows, npm 12, the site pages in a browser, a real update from 1.5.2, a full feature built with the new skills.
