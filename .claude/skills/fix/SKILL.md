---
name: fix
description: Turn a bug, a small unplanned change, a security finding from /secure project, or removal of a shipped feature into a small fenced work item with a spec, then run it through the same gates. Use for /fix, "there's a bug", "change X", "patch this vulnerability".
disable-model-invocation: true
---

# fix — small work item, same gates

1. Understand the problem. For an unclear failure, run `/debug` first. Search
   for an existing work item that already covers it.
2. Create the folder by copying `factory/work/_template/` to
   `factory/work/fix-<slug>/`. In front matter: `id: "fix-<slug>"`,
   `kind: fix`, `branch: "fix/<slug>"`, `needs: []`, a narrow `touches:`.
3. Write a short spec (low risk: use the short form in the template): Goal, the reproduction as AC1 (`IF … THEN THE SYSTEM
   SHALL …`), the regression test as the first build step, Security section
   (triage + only the controls this change touches; a security fix always
   includes an abuse case reproducing the exploit), and 1–4 steps.
4. Run `.claude/checks/spec-critic.md` once yourself (no subagent); fold in fixes; ask the user to approve.
   On yes: `node scripts/factory.mjs set fix-<slug> approved`.
5. Offer `/implement fix-<slug>` (in its own worktree). A fix can be
   in flight alongside features when their fences don't overlap.

Security fixes with an active exploit: say so plainly, mark `risk: high`, and
keep details out of commit messages until the user decides on disclosure.
