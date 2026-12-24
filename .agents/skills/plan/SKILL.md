---
name: plan
description: Create or refresh the project plan, the dependency-aware build plan, and the distilled project overview. Use for /plan (interview + draft plans), /plan overview (regenerate the overview), or when the user wants to add features to the roadmap.
disable-model-invocation: true
---

# plan — plans and overview

The plans are the user's documents. Draft and propose; write only after the
user approves the text.

## /plan (no argument): interview → draft

1. Read `factory/project-plan.md`, `factory/build-plan.md`, and the requirements
   source if one is named. If they are already filled in, skip to "overview".
2. Interview in at most 3 AskUserQuestion rounds (≤4 questions each): product
   and users; roles and what each may do; main data and its sensitivity;
   stack and hosting; the first release's features; and three security
   questions: who might attack or misuse this, what would hurt most if it leaked,
   broke or was lost, and which risks they accept for now. Every spec uses the answers.
3. Draft both files. The build plan must:
   - use the exact line format in the file header (`· needs:`),
   - slice features vertically (each one is a usable slice, not a layer),
   - keep each item small enough for one reviewable branch (split into `3a/3b`),
   - make dependencies explicit and minimal, so independent features can start
     together (e.g. Profile and Projects both need Auth, not each other),
   - put auth/roles first when any feature depends on identity.
4. Show the drafts; write them after the user's yes. Then do "overview".

## /plan overview

Distil the two plans (and the requirements source — point to it, never restate
it) into `factory/context/project-overview.md`, under 20 KB: product summary,
roles & permissions table, data model with sensitivity, stack, trust boundaries
(where untrusted input enters, where auth is checked, what is secret), a
dependency graph of the build plan (Mermaid `graph LR`), and which features can
start together in the first wave. Then run `node scripts/factory.mjs board`.

If the requirements source describes features the build plan lacks, propose
the missing lines (with `needs:`) and add them only after the user approves.

Offer one reviewed local commit of the plans on the default branch (show the
diff, ask first). Suggest `/design system` (if the product has UI and no design system yet), then `/spec next 3`.
