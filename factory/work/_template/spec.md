---
id: "<build-plan id, e.g. 3 or 3a>"
title: "<title>"
kind: feature            # feature | fix
status: draft            # `set <id> approved` also records what was approved · draft → approved → building → verifying → securing → reviewing → ready → shipped | blocked
risk: low                # low | medium | high — from security-standards S1 triage
ui: false                # true when users see or interact with anything new → /design writes ui.md
needs: []                # build-plan ids that must be shipped first
touches:                 # every path/glob this item may create or edit — the build's fence
  - "src/example/**"
branch: "feature/<slug>"
attempt: 1
---

# <Title>

## 1. Goal

What this delivers and why it matters, in two sentences. Who benefits.
**Target** (optional): one measurable result, e.g. "list loads in under 1 s with 1,000 rows".

## 2. Requirements (verbatim)

Every line from the requirements source and every recorded decision that
applies, copied word for word. Each one is covered by an acceptance criterion
below that uses the same literal values. Omit when nothing applies.

- R1. <copied line> — _source: docs/prd.md §2.3_

## 3. Scope

**In:** …
**Out (deferred or never):** …

## 4. Behavior — acceptance criteria (EARS)

Write each as one testable sentence. Patterns:
`WHEN <trigger> THE SYSTEM SHALL <response>` ·
`WHILE <state> …` · `IF <unwanted condition> THEN THE SYSTEM SHALL …` ·
`WHERE <feature flag/option> …`. Give each an ID; tests reference it.

| ID | Criterion | Covers | Verified by |
|---|---|---|---|
| AC1 | WHEN a signed-in user submits a valid form THE SYSTEM SHALL … | R1 | unit / e2e / manual |
| AC2 | IF the name is empty THEN THE SYSTEM SHALL show "…" and save nothing | R2 | unit |
| UI1 | (from ui.md) WHEN … THE SYSTEM SHALL … | — | ui-critic / e2e |

### State coverage

| State | What the user sees |
|---|---|
| Loading | |
| Empty | |
| Success | |
| Validation error | |
| Denied / not found | |
| Unexpected error | |

## 5. Security

<!-- Low risk, short form: keep the Risk line and only the SR and AB rows that apply; delete 5.1, 5.2,
     5.3 and 5.6, the state table when there is no UI, and any empty section. Medium/high: keep everything. -->

**Risk:** <low|medium|high> — triage answers: <which S1 questions were yes, or "none">

### 5.1 Assets and data classification

| Data / field | Class (public/internal/personal/secret/payment) | Stored where | Returned to client? |
|---|---|---|---|

### 5.2 Trust boundaries and entry points

| Entry point (route / action / job) | Caller | AuthN | Input schema |
|---|---|---|---|

### 5.3 Authorization matrix

| Action | Visitor | Owner | Other user | Admin |
|---|---|---|---|---|
| | deny | allow | deny (404) | |

Ownership rule as code: `<e.g. where: { id, ownerId: session.userId }>`.

### 5.4 Security requirements

Controls from `security-standards.md` that apply, each made concrete. Mark the
rest "n/a — <reason>" in one line.

- SR1. (S3) … *Done when:* …
- SR2. (S4) … *Done when:* …
- n/a: S5 uploads — feature has no upload.

### 5.5 Abuse cases

How an attacker or careless user would misuse this, and the required outcome.
Every abuse case gets an automated test.

| ID | Misuse | Required outcome | Test |
|---|---|---|---|
| AB1 | Unauthenticated request to <entry> | 401, no side effect | |
| AB2 | User A requests User B's <object id> | 404, nothing leaked | |
| AB3 | Oversized / malformed payload | 400, nothing stored | |

### 5.6 Threat model

Required for medium/high risk — see `threat-model.md` in this folder. Link the
mitigations back to SR/AB IDs. Low risk: "not required (low risk)".

## 6. Design

### UI & UX
`ui: true` → see `ui.md` (flow, wireframes, states, microcopy). Its `UI#`
criteria are copied into §4, and its design score must be 10/12 or higher.
`ui: false` → "No user-facing UI."

### Files / areas
Every file this touches must also be in front-matter `touches:`.

### Data / contracts
Schema changes, API shapes (request, response, error), types. Exact names,
types, limits, defaults, uniqueness, and error codes.

### New dependencies
`none` — or: name · why the stdlib/existing deps can't do it · licence · last release · weekly downloads · typosquat check.

## 7. Build steps

Small, ordered, each leaves the app working. `/build` ticks them off, so a
fresh session resumes at the first unchecked box.

- [ ] **S1 — <step>** — what. *Done when:* <observable result + which AC/SR/AB it satisfies>.
- [ ] **S2 — <step>** — …
- [ ] **S3 — Screens** (ui items) — build per ui.md using only design-system tokens/components. *Done when:* UI1–UIn hold at 375/768/1440, all states reachable.
- [ ] **S4 — Security tests** — tests for every AB and SR. *Done when:* they fail on a deliberately broken guard and pass on the real one.

## 8. Test plan

- Unit: …
- Integration / e2e: …
- Manual "try it now" (one short path a human can click): …

## 9. Notes for the build

Conventions, gotchas, the simplest-option choices already made (and why).

## 10. Open questions

Only decisions that change behavior, data, security or cost. Empty = none.
`/implement` will not start an item with open questions.

---
<!-- Filled by /spec -->
**Spec critic:** same-session · <n> findings: <dropped>/<fixed>/<needs you>
**Spec score:** <n>/10 (rubric in .claude/skills/spec/reference/rubric.md)
**Design score:** <n>/12 or n/a (ui.md)
**Approved by user:** <date, in chat> — set `status: approved` only after the user says so.
