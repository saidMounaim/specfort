---
id: "fix-spec-check-icon"
title: "Spec and check favicon, no em dashes in public text"
kind: fix
status: shipped
risk: low
ui: true
needs: []
touches:
  - "site/favicon.svg"
  - "site/apple-touch-icon.png"
  - "site/index.html"
  - "site/docs.html"
  - "README.md"
  - "package.json"
branch: "fix/spec-check-icon"
attempt: 1
---

# Spec and check favicon, no em dashes in public text

## 1. Goal

Make the icon say what Specfort does (a spec that passed its check), and remove
em dashes from the text people read about the project.

## 2. Requirements (verbatim)

- R1. "avoid emdash, in description and do not generate emdash please" (source: user, in chat, 2026-12-24)
- R2. "change favicon change it to something has related to check or something like spec.." (source: user, in chat, 2026-12-24)

## 3. Scope

**In:** both icon files and their links; every em dash in the site, `README.md`
and the `package.json` description, replaced by a colon, comma, period or
parentheses without changing the meaning.
**Out:** the wordmark; text printed by the CLI; the receipt heading format,
which the gate parses; skills, checks and templates; the GitHub repository
description, which only the owner can edit.

## 4. Behavior: acceptance criteria

| ID | Criterion | Covers | Verified by |
|---|---|---|---|
| AC1 | IF `site/`, `README.md` or `package.json` is searched for an em dash THEN THE SYSTEM SHALL contain none | R1 | search |
| AC2 | THE SYSTEM SHALL keep every docs id, link, table and command working after the text changes | R1 | script comparing with `main` |
| UI1 | THE SYSTEM SHALL show spec lines with a check as the tab and home-screen icon, legible at 16 px on light and dark tabs | R2 | viewed at 16, 32 and 180 px |
| UI2 | WHEN a returning visitor loads the site THE SYSTEM SHALL request the new icon, not the cached one | R2 | links use `?v=3` |

States: static files, so no loading, empty or error states.

## 5. Security

**Risk:** low, no triage question is yes. Static text and images; no input, data or access control.

- SR1. The SVG has no script, event handler or external reference. *Done when:* AB1 passes.

| ID | Misuse | Required outcome | Test |
|---|---|---|---|
| AB1 | The icon carries active content | None present | search the SVG for `script`, `on*=`, `href` |

Threat model: not required (low risk).

## 6. Design

See `ui.md`. **New dependencies:** none.

## 7. Build steps

- [x] **S1 Icon:** SVG, 180 px PNG, versioned links. *Done when:* UI1, UI2 and AB1 hold.
- [x] **S2 Text:** replace the em dashes. *Done when:* AC1 and AC2 hold.

## 8. Test plan

Search, content comparison, `npm test`, `scan`, `ui-lint`, and the icon viewed at each size.

## 9. Notes for the build

Docs headings change from "Step 1 (dash) Onboard" to "Step 1: Onboard"; their ids stay.

## 10. Open questions

None.

---
**Spec critic:** same-session · nothing important left
**Spec score:** 9/10
**Design score:** 11/12
**Approved by user:** 2026-12-24, in chat, choosing icon C over A: "C please"
