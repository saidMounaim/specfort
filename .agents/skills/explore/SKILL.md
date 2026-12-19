---
name: explore
description: Investigate an idea, question or approach against the real code without writing any files — feasibility, affected areas, security implications, rough size, and whether it would conflict with in-flight work. Use for /explore, "how would we…", "is it possible to…", "what would it take".
---

# explore — think before planning

Read-only. Never write files or start work items.

1. Restate the idea in one sentence.
2. Find the relevant code (routes, models, components, auth) and any work items
   whose `touches:` overlap (`node scripts/factory.mjs board`, then grep specs).
3. Answer: how it would work here (2–3 options max, recommended first), the
   files it would touch, the S1 security triage result and the main threats,
   new dependencies (prefer none), size (S/M/L, or "split into N items"), and
   conflicts with in-flight work.
4. End with the next step: a proposed build-plan line with `· needs:` (for
   `/plan` or `/spec`), a `/fix`, or "not worth it, because…".
