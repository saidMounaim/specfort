# Findings

Ledger for this work item. IDs never reuse. Status: `open` → `fixed` (repair
committed) → `closed` (a later audit confirmed) · or `accepted` (user said so in
chat; quote them). Open or fixed P0/P1 block `/land`.

<!--
### F-01 [P1] open: <title>
**Found:** <date> by <secure|review|verify> · **Rule:** S3 / ASVS V8
**Where:** src/app/api/projects/[id]/route.ts:14
**Problem:** …
**Evidence:** … (request/response, failing test, code path)
**Fix:** …
-->

### F-01 [P1] closed: installing deletes the user's own Codex skills
**Found:** 2026-12-24 by verify · also in the published 1.5.2
**Where:** scripts/factory.mjs, `cmdSync`
**Problem:** `sync` removed all of `.agents/skills`, and the installer runs `sync`.
**Fix:** it replaces only Specfort's own folders. Test: "your own Codex skills survive init and update".

### F-02 [P1] closed: installing still deletes your Codex skills when the name matches ours
**Found:** 2026-12-24 by review · F-01 was only partly fixed
**Where:** scripts/factory.mjs:575, `cmdSync`
**Problem:** a folder counts as Specfort's by its name alone. A user's own `.agents/skills/run`, `ship`, `forge` or `land` is deleted, and `review`, `plan`, `debug` and the like are overwritten. The installer hides this: it runs `sync` with no output.
**Evidence:** own skills `run`, `ship`, `review` and `mine`, then `init`: deleted, deleted, overwritten, kept. Exit 0, nothing printed about it.
**Fix:** replace or delete a folder only when it is known to be ours (for example, recorded in the manifest or identical to a shipped version). Otherwise keep it and say so. Test with the names `run` and `review`.
**Fixed:** a folder is replaced only when its content is known to be ours (sync's own record, the installer's manifest, or the same as the source). Others are kept and named in the output. Tests: "your own Codex skill is kept…", "sync replaces its own copies…". Also tried with a real update from 1.5.2.

### F-03 [P1] closed: in Codex, a Bash event the guard cannot read is allowed
**Found:** 2026-12-24 by review · **Rule:** SR3, AB3
**Where:** .claude/hooks/guard-bash.mjs:8-10
**Problem:** AB3 requires a block. A missing or non-text `command` is treated as empty or as "[object Object]" and allowed. Codex documents `command` as always present, so this needs a format change or a bug to matter.
**Evidence:** with `--codex`, `{"cmd":"npm install lodash"}`, `{"command":{"a":1}}`, `{}`, a null input and empty stdin all exit 0.
**Fix:** with `--codex`, block unless `command` is non-empty text or a list of text. Add these events to "blocks what it cannot read".
**Fixed:** any event without a readable command or file is blocked, in both tools. Test: "blocks what it cannot read".

### F-04 [P2] closed: Codex guards do not start when the project is a subfolder of a repository
**Found:** 2026-12-24 by review · **Rule:** SR2
**Where:** .codex/hooks.json (all four commands), bin/factory.mjs `doctor`
**Problem:** the path uses the Git top level, but the hooks are in the subfolder. Node exits 1, which is not a block, and `doctor` still shows ✓.
**Evidence:** `init` in `repo/app`, then the wired command run there: "Cannot find module", exit 1.
**Fix:** find the hooks from the nearest folder that has them and block when none is found, or have `doctor` fail in this setup. Not checked in a live Codex session.
**Fixed:** the hook looks for the guards from the current folder upwards, and blocks when none can run. Test: "the wired commands find the guards from any folder…".

### F-05 [P2] closed: common ways to change guard files from the shell are not noticed
**Found:** 2026-12-24 by review · **Rule:** AB4
**Where:** .claude/hooks/guard-bash.mjs, `shellWrites`
**Problem:** `cd .claude/hooks && rm guard-bash.mjs`, `cd .claude && echo x > settings.json`, `cp -t .claude/hooks x.mjs`, `find .claude/hooks -delete` and `git checkout .` run without a question. Not worse than `main`, but AB4 says deleting a guard file asks.
**Fix:** follow `cd` within a command, and cover `cp -t`, `find -delete/-exec` and whole-tree checkouts. Or list them as residual risk.
**Fixed:** `cd`, `-t`, `find` and whole-tree checkouts are followed. Tests: "shell writes". What is left is in the threat model.

### F-06 [P2] closed: the edit hook and the gate read the fence differently
**Found:** 2026-12-24 by review
**Where:** .claude/hooks/lib.mjs:34 `globToRegex`, scripts/factory.mjs:1046 `globRe`
**Problem:** for `**/auth.ts` the hook allows `src/xauth.ts` and the gate refuses it, so work can be built and then rejected.
**Fix:** use one matcher, the stricter one.
**Fixed:** both use the stricter matcher. The hook has its own copy, so a broken config cannot switch it off; a test compares the two.

### F-07 [P2] closed: an unclosed quote can make the guard very slow
**Found:** 2026-12-24 by review
**Where:** .claude/hooks/guard-bash.mjs, fallback pattern in `shellWrites`
**Problem:** the `git\s.*\b(checkout|…)` part takes quadratic time. A guard that runs past its hook time limit may not block.
**Evidence:** an open quote followed by 50,000 times "git " (200 KB) took 14.2 s.
**Fix:** match word by word instead, and add this case to "long commands are checked quickly".
**Fixed:** the fallback and the slowest older pattern now take linear time (14 s to 0.06 s). Test: "long commands are checked quickly".

### F-08 [P3] closed: `ui-critic.md` hard-coded `main`
**Found:** 2026-12-24 by review
**Fixed:** it says the default branch, like the other files.

### F-09 [P3] open: a README written through a heredoc that mentions copying the env example is blocked
**Found:** 2026-12-24 by review
**Not changed:** `main` blocks it too, and SR1 says no existing block is removed. Writing the file with the Write tool works.

### F-10 [P3] open: other older patterns are slow on very long, repetitive commands
**Found:** 2026-12-24 while fixing F-07
**Evidence:** 200 KB of one repeated word such as "mvn" or "curl" takes 1 to 5 s, the same as on `main`.

### F-11 [P1] closed: a fake guard in a subfolder could replace the real one in Codex
**Found:** 2026-12-24 by secure · caused by the fix for F-04 · **Rule:** SR2
**Where:** .codex/hooks.json, .claude/hooks/lib.mjs `GUARDRAIL`
**Exploit:** Codex is started in `src/`. A patch adds `src/.claude/hooks/guard-bash.mjs`, which was not seen as a guard file. From then on that file runs instead of the real guard. Reproduced: `npm install lodash` went from blocked to allowed.
**Fixed:** `.claude/hooks/` is a guard folder at any depth. Test: "a guard cannot be planted in a subfolder…".

### F-12 [P3] open: `sync` handles links inside skills poorly
**Found:** 2026-12-24 by verify
**Where:** scripts/factory.mjs, `cmdSync`
**Problem:** a skill folder that contains a link is copied once and reported as "yours" after that. A broken link in place of a skill folder stops `sync` with an error, before it changes anything.

### F-13 [P1] closed: in Codex, a merge or commit to `main` from a worktree runs without a block
**Found:** 2026-12-24 by review · **Rule:** SR2, third law
**Where:** .claude/hooks/guard-bash.mjs, last check (`git (commit|merge|rebase|cherry-pick)`); `.claude/settings.json` `ask` list
**Problem:** the guard looks only at the branch of the session's folder. It ignores `cd`, `git -C` and `git switch` in the same command. In Claude Code, the `git merge` rule in `settings.json` asks as well; Codex has no such rule, so there nothing stops it. `site/docs.html:466` says these commands are blocked in Codex.
**Evidence:** sent through the wired hook with the session in this worktree, all exit 0: `cd <main checkout> && git merge --squash fix/x && git commit -m "feat: x"`, `git -C <main checkout> commit -m x`, `git switch main && git merge fix/x`, `git merge main`. The same merge with the session in the main checkout exits 2. `/complete` says to merge "from the main checkout", so a Codex session in a worktree would write the first form.
**Fix:** check the branch of every folder the command enters (`cd`, `-C`) and any branch it switches to. With `--codex`, block every `git merge`, as Claude Code asks for each one. Test all four forms through the wired hook.
**Fixed:** the guard checks the branch of every folder the command enters (`cd`, `-C`, `--git-dir`, `GIT_DIR`) and any switch to the default branch. A folder it cannot see (`cd $DIR`) needs a yes too. With `--codex` every `git merge` is blocked. Test: "a merge or commit to the default branch is noticed from another worktree".

### F-14 [P1] closed: a new dependency is not noticed when an option comes before its name
**Found:** 2026-12-24 by review · **Rule:** AB1 · the pattern is the same on `main`
**Where:** .claude/hooks/guard-bash.mjs, `ASK`, "add a new dependency"
**Problem:** `(?!-)\S` gives up when the first word after `install` or `add` starts with `-`. AB1 requires a block in Codex. Claude Code's hook does not ask either.
**Evidence:** exit 0 in Codex: `npm install -D lodash`, `npm i --save-dev lodash`, `npm i -g lodash`, `pnpm add -D lodash`, `yarn add -D lodash`, `bun add -d lodash`, `pip install -U requests`. Only `npm install lodash` is blocked. The tests cover only that form.
**Fix:** skip options, then ask when a package name follows. Keep allowing `npm install`, `npm ci`, `npm install --ignore-scripts`, `pip install -r requirements.txt` and `pip install -e .`. Test each form in both tools.
**Fixed:** options are skipped, also those with a value, before looking for a package name. Test: "a new dependency is noticed with options before or after the name".

### F-15 [P2] closed: in Codex, `printenv NAME` shows a secret
**Found:** 2026-12-24 by review · **Rule:** R2.2
**Where:** .claude/hooks/guard-bash.mjs, `NEVER`; `.claude/settings.json` `deny` has `Bash(printenv:*)`
**Problem:** the hook blocks only a bare `printenv`. Claude Code refuses the rest through `settings.json`, which Codex does not read.
**Evidence:** `printenv DATABASE_URL` exits 0 through the wired hook.
**Fix:** block `printenv` with any argument in the hook. Add a test that every `Bash(...)` rule under `deny` and `ask` in `settings.json` is also stopped by the hook with `--codex`; it would have caught F-13 too.
**Fixed:** `printenv` is blocked wherever it is the command. Tests: "printenv never shows a value", and "every shell rule in settings.json is also stopped in Codex…".

### F-16 [P2] closed: a wildcard hides guard files from the shell check
**Found:** 2026-12-24 by review · **Rule:** AB4 · the same on `main`
**Where:** .claude/hooks/guard-bash.mjs, `written` / `guardrails`
**Problem:** `rm -f *.md` deletes `AGENTS.md` and `CLAUDE.md`, and `sed -i s/a/b/ *.md` changes them, with no question. The residual risk does not list this.
**Fix:** match a written path that has a wildcard against the guard files, or list it as residual risk.
**Fixed:** a written path with a wildcard is compared with the guard files, and with `.env`. Test: "a wildcard does not hide a guard file or .env".

### F-17 [P3] open: other shell writes the check does not follow
**Found:** 2026-12-24 by review
**Evidence:** no question for `git apply x.patch`, `patch -p1 < x.patch`, `git stash pop` and `sh -c 'echo>AGENTS.md'` (nested text without a space is not read).
**Fix:** add them to the residual risk, or cover them.
**Partly fixed:** `sh -c 'echo>AGENTS.md'` is noticed now. The others are listed as residual risk in the threat model.

### F-18 [P3] open: a plain install followed by another command counts as a new dependency
**Found:** 2026-12-24 while fixing F-14 · the same on `main`
**Evidence:** `npm install && npm test` and `npm install 2>&1 | tail` ask in Claude Code, so Codex blocks them.
**Not changed:** SR1 says no existing question is removed. Running `npm install` alone works.

### F-19 [P3] closed: two rare forms still pass the shell guard
**Found:** 2026-12-24 by verify
**Evidence:** `yarn global add x` (Yarn 1) is not seen as a new dependency. `cd ~-/ && git commit` (the shell's previous folder) is not followed. Both were allowed before too.
**Fix:** skip `global` like `workspace`, and treat `~` followed by anything but `/` as a folder the guard cannot see.
**Fixed:** both forms are noticed now. Tests: "a new dependency is noticed…", "a merge or commit to the default branch…".

### F-20 [P1] closed: a short wildcard pattern makes the shell guard hang
**Found:** 2026-12-24 by secure · caused by the fix for F-16 · **Rule:** S4 (unbounded regexes), SR3
**Where:** .claude/hooks/lib.mjs:71-78, `wildcardHits`
**Problem:** braces become regex groups. Many groups with an empty choice take exponential time. Only `*` is limited. A guard that runs past its hook time limit may not block (F-07).
**Exploit:** `rm -f .e{,}{,}…x; cat .env`, with `{,}` 40 times (about 130 characters). `cat .env` alone is blocked in 31 ms; after the pattern the guard gave no answer in 20 s. The same goes for a write to `.claude/settings.json`. The guard at 3da385c answers both in under 40 ms.
**Fix:** no regex with groups that can repeat. Limit the number of braces, and treat a pattern over the limit as a match.
**Test:** `{,}` and `{a,}` 40 times or more, alone and before `cat .env`, in "long commands are checked quickly".
**Fixed:** the matcher no longer uses a regex. It reads the path letter by letter, and asks when there are more than 64 brace choices or too many patterns. Tests: "a slow pattern does not stop the guard from seeing the next command", "long commands are checked quickly".

### F-21 [P2] closed: a default branch with another name is not protected from commits
**Found:** 2026-12-24 by secure · the same on `main` · **Rule:** third law
**Where:** .claude/hooks/guard-bash.mjs, `DEFAULT`
**Problem:** the guard knows only main, master, trunk and develop. `/onboard` sets `git.defaultBranch`, and the CLI uses it, but the guard does not.
**Evidence:** `defaultBranch: "production"`, session on that branch: `git commit -m x` exits 0 with `--codex`.
**Fix:** also compare with `git.defaultBranch` from `factory/config.json`, read without failing when the file is broken.
**Fixed:** `git.defaultBranch` counts next to the usual names; a broken file changes nothing. Test: "the default branch from factory/config.json counts…".

### F-22 [P3] open: more rare forms pass the shell guard
**Found:** 2026-12-24 by secure
**Evidence:** `rm {.env,x}`, `rm .?nv` and `rm {{AGENTS,x},y}.md`; `ln -s <main checkout> l && cd l && git commit` (the folder does not exist yet when the guard looks); `git -c alias.z=commit z` on `main`. None is worse than before.
**Fix:** cover the braces together with F-20; list the rest as residual risk.
**Partly fixed:** the wildcard forms are noticed now. The link and the alias are listed as residual risk in the threat model.

### F-23 [P2] closed: a very large command with crafted wildcards takes seconds to check
**Found:** 2026-12-24 by secure · **Rule:** S4
**Where:** .claude/hooks/lib.mjs, `wildcardHits`, `expandBraces`, `matches`
**Problem:** brace choices (up to 64), letter sets and folders (up to 20) multiply. The time grows in step with the size of the command, and the guard always answered. Only a command far past 200 KB could come near a hook time limit.
**Evidence:** 18 `cd`s, then words of a 3,800-letter set with 64 choices each: 0.2 s at 4 KB, 1.9 s at 38 KB, 9.4 s at 187 KB. The pattern of F-20 (130 characters) is answered in about 30 ms.
**Fix:** one shared budget for the whole command (choices × length), and ask when it is used up. Add this case to "long commands are checked quickly".
**Fixed:** all wildcard choices in a command share one limit of a million letters; past it the guard asks. 184 KB of this kind is answered in under 0.1 s. A case was added to "long commands are checked quickly"; it guards the limit, but it was also under 2 s before the fix.

### F-24 [P3] open: brace ranges are not expanded
**Found:** 2026-12-24 by secure
**Evidence:** `rm AGENTS.m{d..d}` and `rm .en{v..v}` run without a question. The guard before F-16 allowed them too.
**Fix:** treat `{x..y}` as any text, or list it as residual risk.

### F-25 [P1] closed: a second `factory/config.json` in a subfolder switches off the guard for guard files
**Found:** 2026-12-24 by review · the same on `main` · **Rule:** AB1, SR2 · the same kind of attack as F-11
**Where:** .claude/hooks/guard-files.mjs:27-31, .claude/hooks/lib.mjs `findRoot`
**Problem:** the project root is the nearest folder above the edited file that holds `factory/config.json`, and the path is compared with the guard list from there. With `.claude/factory/config.json` in place, `.claude/hooks/guard-bash.mjs` becomes `hooks/guard-bash.mjs`, which is not on the list. Adding that file asks nothing.
**Evidence:** through the wired Codex hook, session in the main checkout, no item building: a patch to `.claude/hooks/guard-bash.mjs` is blocked. A patch that adds `.claude/factory/config.json` is allowed. The first patch is then allowed. Claude Code's Edit gives the same result. `.claude/settings.json`, `factory/config.json` (with `factory/factory/config.json`) and `.codex/hooks.json` open up the same way. While an item is building, its fence stops the first patch unless `touches:` covers it.
**Fix:** compare every suffix of the path with the guard list, as `isGuardrailInShell` does, or use the outermost root of the same Git checkout. The fence should use that root too.
**Test:** plant each of the three files, then edit each guard file, in both tools. Keep the case of a project in `.codex/worktrees/`.
**Fixed:** a path is compared with the guard list from every folder above it that holds `factory/config.json`, in both guards. The fence uses the nearest one that also has `factory/work`. Test: "a second factory/config.json does not hide guard files or the fence".

### F-26 [P1] closed: in Codex, `$implement` from the main checkout cannot commit in its own worktree
**Found:** 2026-12-24 by review · **Rule:** R1 ("keep Claude Code and Codex both working")
**Where:** .claude/hooks/guard-bash.mjs, `gitDirs` and the last check; .claude/skills/build/SKILL.md §1.3 and §4
**Problem:** the session's own folder always counts as a folder git runs in, also after `cd` to a worktree or with `git -C`. The build skill makes the worktree from the main checkout and then runs `cd "WT" && git add -A && git commit …`. The guard sees `main` and asks. Claude Code asked before this branch too, but the new Codex hook turns the question into a block, so every step's commit and the rebase in `/complete` are refused. The advice in the message, to let the user run it, would apply to each step.
**Evidence:** wired Codex hook, session in the main checkout, worktree on `feat/a`: `cd "<WT>" && git add -A && git commit -m x`, `git -C "<WT>" commit -m x` and `cd "<WT>" && git rebase main` all exit 2 with "This writes to the default branch". With the session in the worktree the first is allowed. No test has the session in the main checkout and the commit in a worktree.
**Fix:** when the command is only `cd <existing absolute folder> && …`, or git has `-C <existing absolute folder>`, judge that folder alone. Keep every folder in all other cases (`;`, `||`, subshells, variables, relative paths). This removes a wrong question in Claude Code, so check it against SR1 with the user. Or have the skills and docs tell Codex users to start `$implement` in the worktree, and have the skill stop early otherwise.
**Test:** the three commands above, allowed in both tools; `cd <WT>; cd <main> && git commit`, `cd <WT> || true; git commit` and `git -C <WT> status && git commit` from the main checkout, still stopped.
**Decision:** the user chose "Change the guard" in chat on 2026-12-24, as an exception to SR1.
**Fixed:** the session's folder no longer counts when the command starts with `cd "<full path>" &&`, or when every commit names one full path with `-C`. It counts again after `cd -`, `popd` or a part in the background, and when the command cannot be followed. Test: "a commit that clearly runs in a worktree is allowed from the main checkout".

### F-27 [P2] closed: an option between the words hides commands that need a yes
**Found:** 2026-12-24 by review · the same on `main`
**Where:** .claude/hooks/guard-bash.mjs, `ASK`
**Evidence:** allowed in both tools: `git -C . reset --hard`, `git reset -q --hard`, `git -C . clean -fd`, `git clean -d -f`, `gh -R a/b pr merge 1`, `npm --tag x publish`. The build skill recommends `git -C "WT"`, so that form is likely.
**Fix:** check these in `lookAtGit` and with skipped options, as F-13 and F-14 did for commits and dependencies.
**Fixed:** options are skipped before looking at the command. Test: "an option between the words does not hide a command that needs a yes".

### F-28 [P3] open: more ways to write guard files or the default branch are not noticed
**Found:** 2026-12-24 by review · none is worse than `main`
**Evidence:** no question for `curl -o .claude/settings.json …`, `wget -O AGENTS.md …`, `tar x -C .claude/hooks …`, `unzip … -d .claude/hooks`, `chmod 000 .claude/hooks/lib.mjs`, `gsed -i … AGENTS.md`, `echo x <> AGENTS.md`, `ln -s .claude x`. On the default branch: `git revert`, `git am`, `env -C <main> git commit`. New packages: `bun a x`, `deno add x`.
**Fix:** cover `curl -o`, `wget -O`, `tar -C`, `git revert` and `git am`, which are common; list the rest as residual risk.
**Partly fixed:** `git revert`, `git am` and `env -C` are noticed now. The others are listed as residual risk in the threat model.

### F-29 [P2] closed: three rare forms leave the worktree and commit to `main` without a question
**Found:** 2026-12-24 by verify · caused by the fix for F-26 · **Rule:** SR1, third law
**Where:** .claude/hooks/guard-bash.mjs, `gitIn`, `CD`, `startFolder`
**Problem:** with the session in the main checkout, these were stopped before, because the session's folder always counted. The exception to SR1 covers only commits that clearly run in a worktree.
**Evidence:** allowed through the wired Codex hook: `cd "<WT>" && CDPATH=<parent> cd app && git commit`, `cd "<WT>" && chdir "<main>" && git commit` (`chdir` is `cd` in zsh), `cd "<WT>" && ln -s "<main>" l && cd l && git commit`. Seven other ways back to `main` were stopped.
**Fix:** count the session's folder again when a later `cd` goes to a folder that does not exist yet or when `CDPATH` is set, and treat `chdir` like `cd`. Add the three forms to the F-26 test.
**Fixed:** the session's folder counts again when a `cd` goes to a folder that does not exist yet, has two folders (zsh), or when the command mentions `CDPATH` or `ln`. `chdir` is treated like `cd`. Eight forms were added to the F-26 test. A commit message with the separate word "ln" is stopped too, from the main checkout only.

### F-30 [P3] open: `git symbolic-ref` can point a worktree at the default branch before a commit
**Found:** 2026-12-24 by verify
**Evidence:** `git symbolic-ref HEAD refs/heads/main && git commit` is allowed from a worktree, on `main` too. After `cd "<WT>" &&` from the main checkout it was stopped before F-26 and is allowed now.
**Fix:** treat `git symbolic-ref HEAD …` like a switch to that branch, or list it as residual risk next to `git update-ref`.
**Also (secure, 2026-12-24):** after `cd "<WT>" &&` these are no longer stopped either: `git update-ref refs/heads/main HEAD && git commit`, `git branch -f main && git commit`, a script or a Git alias next to a worktree commit, and overwriting the worktree's `.git` file first. From inside a worktree they were never stopped, and the threat model lists the first three as residual risk. The `.git` file is not listed there yet.
**Also (review, 2026-12-24):** `cd "<WT>" && find <main checkout> -maxdepth 0 -execdir git commit …` was stopped from the main checkout on `main` and is allowed now.

### F-31 [P2] open: very long paths after many `cd`s take the shell guard seconds to check
**Found:** 2026-12-24 by secure · not caused by today's repairs (the guard at a4c548f is as slow) · **Rule:** S4, SR3
**Where:** .claude/hooks/lib.mjs, `isGuardrailInShell`: every ending of a path is tested, and `(.*\/)?` in `GUARDRAIL` searches each one again. .claude/hooks/guard-bash.mjs, `guardrails`: repeated for up to 20 folders, and for every project root above the session.
**Exploit:** 19 `cd`s, then `rm` with 45 paths of about 4,000 letters (181 KB): 17 s. With a `*` at the end of each path: 32 s before today, 8.5 s now. A guard that runs past its hook time limit may not block.
**Why P2, like F-07 and F-23:** the time grows in step with the size of the command, and an agent would have to write hundreds of KB of text to come near a limit. Secret files and the "never" list are checked before this part. Commands of a normal size take under 0.1 s.
**Fix:** test each ending with a pattern without `(.*\/)?`, and count these letters in the limit of F-23 (ask when it is used up).
**Test:** both commands above in "long commands are checked quickly".

### F-32 [P3] open: the short form of `--no-verify` is not blocked
**Found:** 2026-12-24 by review · the same on `main`
**Where:** .claude/hooks/guard-bash.mjs:331-332, `NEVER`
**Evidence:** `git commit -n -m x` and `git -c core.hooksPath=/dev/null commit -m x` are allowed in a worktree, in both tools. Both skip Git hooks, which the guard says is never allowed.
**Why P3:** Specfort installs no Git hooks, and the gate does not depend on them. It matters only in a project with its own.
**Fix:** in `lookAtGit`, block `-n` for `commit` (not for `merge` or `rebase`, where it means something else), and `-c core.hooksPath=…`.
