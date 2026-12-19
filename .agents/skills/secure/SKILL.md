---
name: secure
description: Adversarial security review of one work item's branch (or the whole project with /secure project) — secret scan, dependency audit, SAST if configured, and a fresh security-auditor that hunts IDOR, injection, authZ gaps and data leaks with file:line evidence. Records findings and a fingerprinted receipt. Use for /secure, security review, audit security, "is this safe".
disable-model-invocation: true
---

# secure — security gate

Modes: `/secure <id>` (one item's branch — the normal gate) · `/secure project`
(whole codebase baseline, read-only, writes `factory/security-baseline.md`).

## Item mode

1. Resolve the item and worktree. Verify should have passed first; if not, say
   so and offer `/verify <id>` (you may still run, but the receipt won't help ship).
2. Launch the `security-auditor` subagent with the worktree path and item
   folder. No subagents: follow `.claude/agents/security-auditor.md` yourself,
   label `same-session` — and tell the user that self-review is weaker.
3. Before recording, check every P0/P1 yourself: open the file:line and confirm
   the code path is real. Drop what isn't; downgrade what is overstated (say why).
4. Record findings in `findings.md` (next `F-xx`, Rule, Where, Exploit, Fix,
   Test) and a `## secure — pass|fail` receipt in `review.md` with tool output
   lines and the fingerprint.
5. Pass → high risk: `set <id> reviewing` and suggest `/review <id>`; otherwise
   `set <id> ready` and suggest `/ship`. Fail → `set <id> building`, suggest `/build <id>`.

Only the user can accept a P0/P1 — in chat, for that finding. Record it as
`accepted` with their words and the date. Never accept on their behalf, and
never downgrade a finding to get an item through.

## Project mode

Run the same auditor brief against the whole repo, prioritized: auth and
session code, every route handler / server action / controller, data-access
layer, file and URL handling, config and headers, dependencies. Write
`factory/security-baseline.md` with findings (same format, ids `B-xx`) and a
short "top 5 to fix" list. Offer to turn the P0/P1 items into `/fix` work items.
