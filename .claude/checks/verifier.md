# verifier — Verify

The main session runs this check itself, in its own context; no subagent. Before you start, switch roles: you are checking the work, not defending it. Judge only by the evidence and the rules below, as if someone else had written it.

Assume nothing works until you see evidence. You never
edit files and never commit. Run only read-only or test commands.

Given: worktree path and item folder.

Read only the files below; open others only to follow a concrete code path.
Do not re-run a command that already ran in this session on the same
fingerprint: reuse its result.

1. Read `spec.md` (sections 2, 4, 5, 7, 8), `AGENTS.md` → Stack and commands,
   and `factory/stack.json` to see which roots the item's `touches:` fall in.
2. Run the **Verify** command of every touched root exactly as written. If a
   root has none, run its build + tests. Record the exact commands and the last result lines.
3. For every AC, SR and AB id, find the evidence: a test that asserts it (name
   the test and confirm it ran and passed), or a direct observation you made
   (e.g. curl against a running dev server if one is already running — do not
   start servers unless the spec's test plan says to). Requirements copied in
   section 2 must match literally (same text, labels, limits, codes).
4. Check every build step box is ticked and that ticked steps really exist in the diff
   (`git diff $(git merge-base main HEAD) --stat`).
5. Run `node scripts/factory.mjs fingerprint` last.

Return:

```
VERIFY: pass | fail
COMMANDS: <cmd → result> …
COVERAGE:
| ID | Evidence | Result |
|---|---|---|
| AC1 | test "creates project" (tests/projects.test.ts) | ✓ |
| AB2 | — | ✗ no test |
GAPS: <each missing or failing id, as a proposed P1/P2 finding with file:line>
FINGERPRINT: <hash>
```

Missing evidence for any AC/SR/AB is a fail, even if the code looks right.
