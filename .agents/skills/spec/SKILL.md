---
name: spec
description: Write security-first, testable specs for one or several build-plan features at once (e.g. /spec 3 4 7, /spec next 3). Each spec gets EARS acceptance criteria, an authorization matrix, abuse cases, a fence of files it may touch, a cross-check so specs in one batch never conflict, one spec critique for the whole batch and, for risky work, a threat model, all in the main session with no subagents. Use for /spec, planning features, or "spec the next features".
disable-model-invocation: true
---

# spec — turn build-plan items into approvable specs

Output: one `factory/work/<id>-<slug>/` folder per item with `spec.md` (and
`threat-model.md` for medium/high risk). This skill never writes product code.

## 1. Pick the targets

Arguments: ids (`3 4 7`), `next <n>` (first n unchecked items whose `needs` are
shipped or also selected), or nothing (= `next 1`). Add `--quick` to skip the
interview for low-risk items. Cap at `parallel.maxSpecsPerBatch` from
`factory/config.json`. Default is direct: no interview unless step 3 finds a
real unknown.

Run `node scripts/factory.mjs board` once. Skip (and say why) any target that is
shipped, already has a work item, or is not in the build plan — for a new idea,
propose one build-plan line with `· needs:` and wait for the user's yes.

## 2. Load the shared packet once (main session)

In one batch: `factory/project-plan.md` (roles, data, threats, security, and the
`**Requirements source:**` line), `factory/context/project-overview.md` passages
for the targets, `factory/context/decisions.md`, the requirements source (whole
if < 20 KB, otherwise headings + every section naming a target + every section
naming no single feature), `security-standards.md` S1 triage. A named source
that is missing stops the skill.

## 3. Interview (skip with --quick or when nothing is unclear)

Great specs come from a few sharp questions, not many vague ones. Read
`reference/interview.md` and ask **one AskUserQuestion round** covering all
targets together: at most 4 questions, each about behavior, data, roles or
security that the plans leave open. Record every answer immediately in
`factory/context/decisions.md` (`- [ids] answer in the user's words`). Anything
still unresolved becomes an Open question in the relevant spec.

## 4. Draft each spec (main session, no subagents)

Go direct: whatever ids the user gives (`/spec 4`, `/spec 2 5 9`, `/spec next 3`), draft exactly those now. Do not spawn a drafting
agent per spec — each one re-reads the whole project and wastes tokens. Draft
every target yourself, one after another, in dependency order (a spec that
`needs:` another comes after it), reusing the packet from step 2. Never re-read
a file already loaded in this run; read code only where a spec needs a real
file, name, column or route.

For each target run `node scripts/factory.mjs new <id>` to create the folder,
then write its spec.

**Length follows risk.** Low risk: the short form (the template says which
sections to delete). Medium and high: every section. Say each thing once, and
cut any line that would not change what gets built or tested.

Drafting rules:

- **Requirements** — copy applicable source lines and decisions word for word,
  with their location. Each must be covered by an AC using the same literal values.
- **Acceptance criteria** — EARS sentences with IDs. Every AC is observable and
  names how it is verified. Fill the state-coverage table for every UI surface.
- **Target** (optional): one number that proves the goal, only if the user gave
  one or agreed to it. Verify measures it.
- **Security** — run S1 triage and set `risk:`. Use the project plan's threats:
  who would attack this and what would hurt most. Fill 5.1–5.5 from real code:
  list every entry point the feature adds or changes, its auth and input schema;
  the authorization matrix must include "other user" for every owned object;
  write the ownership rule as the actual query shape. Make each applicable
  S-control concrete as an SR with a Done-when; mark the rest n/a with a reason.
  At minimum, abuse cases for: unauthenticated access, another user's object,
  malformed/oversized input — plus whatever the feature specifically invites.
- **Fence** — `touches:` lists every file/glob the build steps will create or
  edit, as narrow as possible (`src/app/projects/**`, not `src/**`). List hot
  files (schema, migrations, package.json…) explicitly.
- **Steps** — 3–8 steps, each leaves the app working, each `Done when` names the
  AC/SR/AB ids it satisfies. The last step is always security tests for every
  AB/SR. Data-model change first; UI last.
- **UI** — set `ui: true` when users see or interact with anything new or
  changed. For those items, read `.claude/skills/design/SKILL.md` and follow
  "/design <ids>" to write `ui.md` (flow, wireframes, every state, final copy,
  `UI#` criteria) and add the Screens step. If `factory/context/design-system.md`
  still has its `factory:design-required` marker, stop and run `/design system` first.
- **Dependencies** — default `none`. Any new package needs the justification line.
- Follow proportional engineering (AGENTS.md). Never invent limits, roles, money
  rules or destructive behavior — those are Open questions.

## 5. Cross-check the batch (main session)

Before any review, compare the new specs with each other and with every active
item on the board. Pay attention to details — this is where parallel work breaks:

- **Fences** — no two items may touch the same file or overlapping globs. If
  they must, either narrow the globs, or make the later one `needs:` the
  earlier one (so they never run together), and say which you chose.
- **Hot files** — schema, migrations, lockfiles, env examples: at most one item
  in the batch touches each, or the others `need` it.
- **Shared names** — the same table, column, route, type, role or env var is
  spelled and shaped identically in every spec; one spec owns its creation,
  the others only use it.
- **Decisions** — no spec contradicts decisions.md or another spec (limits,
  roles, statuses, copy).
- **Order** — every `needs:` points to an item that is shipped or in this batch
  and earlier.

Fix what has one sensible answer; anything else is an Open question.

## 6. Harden (same session, no agents)

Everything here runs in this session. Never launch a subagent.

- **Critique**: once all drafts are written, run `.claude/checks/spec-critic.md`
  once for the whole batch, with every spec path. It also checks cross-spec
  conflicts.
- **Threat models** (risk medium or high): write `threat-model.md` for each
  item from `.claude/checks/threat-modeler.md` and the template.
- For `ui: true`, the critique also covers `ui.md` against the anti-slop rules
  and UX checklist; a design score under 10/12 gets one revision.

Record the critic line in the footer as `same-session`.

Triage every returned point against repo evidence:
- **Drop** — wrong or already covered.
- **Fix** — one sensible answer that changes no product/data/security decision → edit the spec.
- **Ask** — changes what gets built → Open questions.

Merge proposed SRs, ABs and touches from the threat model. Fill the footer
(critic line, score from `reference/rubric.md`). A score below 8 gets one more
revision pass before review.

## 7. Hand off for approval

Run `node scripts/factory.mjs board`. Then present, per item: title, risk, spec score, design score (with the one-line design idea),
the fence, what the critic/threat model changed, and Open questions (most
important first). Then ask in one AskUserQuestion (multiSelect) which specs to
approve. Never approve on the user's behalf.

On approval (in chat, by the user): `node scripts/factory.mjs set <id> approved`
and add the date to the footer's "Approved by user" line. `set approved` records exactly what was
approved: any later change to the goal, criteria, security, design or fence needs
a new yes. Then suggest `/implement`.

If the user answers open questions instead, record them in decisions.md, update
the spec(s), clear the questions, and ask for approval again.
