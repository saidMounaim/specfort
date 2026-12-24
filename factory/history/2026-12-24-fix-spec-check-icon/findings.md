# Findings

Ledger for this work item. IDs never reuse. Status: `open` → `fixed` (repair
committed) → `closed` (a later audit confirmed) · or `accepted` (user said so in
chat; quote them). Open or fixed P0/P1 block `/land`.

<!--
### F-01 [P1] open : <title>
**Found:** <date> by <secure|review|verify> · **Rule:** S3 / ASVS V8
**Where:** src/app/api/projects/[id]/route.ts:14
**Problem:** …
**Evidence:** … (request/response, failing test, code path)
**Fix:** …
-->

### F-01 [P3] open: the end-to-end self-test reads this repo's own work items
**Found:** 2026-12-24 by verify · **Where:** scripts/test/factory.test.mjs:260 (existed before this item, outside its fence)
**Problem:** the test copies all of `factory/`, including `factory/work/`. This item holds `package.json`, so the test's own feature could not start. It is the cause of F-02 in fix-site-redesign too.
**Evidence:** 82/83 on the branch; the failing test passes in a copy without this work item.
**Fix:** a separate `/fix`: delete everything but `_template` from the copied `factory/work/`.
