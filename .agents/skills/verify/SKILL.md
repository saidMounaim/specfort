---
name: verify
description: Prove one built work item against its spec. Runs the Verify command, starts the app and tries every acceptance criterion and bad input like a user would, checks each security requirement and abuse case, says what was not tested, and records a fingerprinted receipt. Use for /verify <id>, "check feature 3 works", "prove it".
disable-model-invocation: true
---

# verify: prove it works

Switch roles: you check the work, you don't defend it. Nothing works until you
have seen it work. Change no product code here; a gap becomes a finding.

1. **Item.** Find it and its worktree with `node scripts/factory.mjs board`.
   All build steps must be ticked, otherwise send it to `/build`. Read the spec
   (unless you just built it) and `factory/stack.json` for the roots that
   `touches:` falls in.
2. **Commands.** Run the Verify command of every touched root exactly as
   written (none: its build and tests). Keep the command and its last lines.
   Never repeat a command that already ran on the same fingerprint.
3. **Use the app** (next section).
4. **Evidence.** For every AC, UI, SR and AB id: a test that asserts it (named,
   and seen passing) or something you observed in step 3. Requirements in spec
   §2 must match literally: same text, labels, limits, codes. Every ticked step
   must really be in `git diff $(git merge-base <default branch> HEAD) --stat`.
   Check the spec's target too, if it has one, by measuring it.
5. **Record.** Run `node scripts/factory.mjs fingerprint` last, then add to
   `review.md`: `## verify — pass|fail` in the template's format, with the
   commands, one line per id, and the "Not tested" list. Missing evidence for
   an AC, SR or AB is a fail and a P1 finding, even if the code looks right.
6. **Next.** Mark each `fixed` finding you confirmed (with its regression test)
   `closed`. Pass: `set <id> securing`, suggest `/secure <id>`. Fail:
   `set <id> building`, list the gaps, suggest `/build <id>`.

## Use the app

Skip only when nothing the item changed can be run, and say so in the receipt.

1. **Start** the root's `dev` command from `factory/stack.json` in the
   background, inside the worktree, on a free port. Note its process id. A CLI
   or library has no server: run the built command or call the public function.
   If it needs secrets or a database you don't have, ask the user; never read
   `.env` and never point it at production.
2. **Try** every acceptance criterion as a user would, with whatever is already
   available: browser tools, `curl`, the terminal, a running emulator. Then try
   to break it: empty, too long, wrong type, repeated submit, signed out,
   another user's id. Use made-up data only.
3. **Look** at the result, not only the status code: the text on screen, what
   was saved, errors in the console and server log.
4. **Stop** the process you started, and only that one. Delete the test data
   you created. `git status` must be clean of leftovers.
5. **Say what you did not test** and why, one line each. "None" must be true.

A bug found here gets a regression test in the repair, so it stays fixed.
