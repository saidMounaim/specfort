---
name: verify
description: Prove one built work item against its spec in the main session — Verify command, every acceptance criterion, security requirement and abuse case — and record a fingerprinted receipt. Use for /verify <id>, "check feature 3 works", "prove it".
disable-model-invocation: true
---

# verify — one item

1. Resolve the item and its worktree (`node scripts/factory.mjs board`). It must
   have all build steps ticked; otherwise send it to `/build`.
2. Follow `.claude/checks/verifier.md` yourself, in this session (no
   subagent). Label the receipt `same-session`.
3. Record in the item's `review.md`:
   `## verify — pass|fail` with date, reviewer, fingerprint, commands and the
   coverage table. Record each gap as a finding in `findings.md` (missing
   evidence for an AC/SR/AB = P1).
4. Pass → `set <id> securing`, suggest `/secure <id>`.
   Fail → `set <id> building`, list the gaps, suggest `/build <id>`.

Also offer the spec's one-line manual "try it now" path so the user can see it
themselves. That is a demo, never a replacement for the receipt.
