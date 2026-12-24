# Findings

Ledger for this work item. IDs never reuse. Status: `open` → `fixed` (repair
committed) → `closed` (a later audit confirmed) · or `accepted` (user said so in
chat; quote them). Open or fixed P0/P1 block `/land`.

<!--
### F-01 [P1] open — <title>
**Found:** <date> by <secure|review|verify> · **Rule:** S3 / ASVS V8
**Where:** src/app/api/projects/[id]/route.ts:14
**Problem:** …
**Evidence:** … (request/response, failing test, code path)
**Fix:** …
-->

### F-01 [P3] open: the wordmark's cyan is 2.75:1 on the light background
**Found:** 2026-12-24 by ui · **Where:** site/style.css `.brand .fort`
**Problem:** below 3:1. WCAG exempts logotypes, and the spec keeps the wordmark unchanged.
**Fix:** use `--accent-text` for "fort" in the light theme, if the brand can change.

### F-02 [P3] open: a self-test fails while any item is `building`
**Found:** 2026-12-24 by verify · **Where:** scripts/test/factory.test.mjs:275 (existed before this item, outside its fence)
**Problem:** the end-to-end test is not isolated from this repo's own active item, so it gets "allow" instead of "block".
**Evidence:** status building: 1 failure. Status verifying, same code: 83/83.
**Fix:** a separate `/fix` that isolates the test from the surrounding project.


### F-03 [P3] open: receipts in the documented format always read as stale
**Found:** 2026-12-24 by verify · **Where:** scripts/factory.mjs `parseReceipts` (existed before this item, outside its fence)
**Problem:** with the `m` flag, `$` ends the match at the first line, so a `Fingerprint:` on the second line, where the template puts it, is never read.
**Evidence:** `gate` reported "stale: null" for three receipts until the fingerprint line was moved first.
**Fix:** a separate `/fix`: end the match at the next heading or the real end of the text, with a test that uses the template's format.
