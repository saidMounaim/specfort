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

### F-01 [P1] closed: a push with quotes inside the word was not seen
**Found:** 2026-12-24 by secure · **Where:** .claude/hooks/guard-bash.mjs, `pushKind`
**Problem:** a shortcut skipped any text without the exact word "push". **Fix:** shortcut removed, tests added.

### F-02 [P1] closed: a redirect joined to "push" hid the push
**Found:** 2026-12-24 by review · **Where:** .claude/hooks/guard-bash.mjs, `readShell`
**Problem:** worse than the old rule for that form. **Fix:** redirects are read as a shell reads them, tests added.

### F-03 [P1] closed: a force flag in $'...' quotes was not seen
**Found:** 2026-12-24 by secure · **Where:** .claude/hooks/guard-bash.mjs, `readShell`
**Fix:** these quotes and their character codes are decoded, tests added.

### F-04 [P3] open: some older rules are slow on very long commands
**Found:** 2026-12-24 by review · **Where:** .claude/hooks/guard-bash.mjs, the `NEVER` and `ASK` patterns (existed before this item)
**Problem:** a 240 KB command that repeats "git" takes about 5 seconds, on main too.
**Fix:** a separate `/fix`.
