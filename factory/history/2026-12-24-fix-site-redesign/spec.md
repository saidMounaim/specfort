---
id: "fix-site-redesign"
title: "Redesign the landing page and docs"
kind: fix
status: shipped
risk: low
ui: true
needs: []
touches:
  - "site/index.html"
  - "site/docs.html"
  - "site/style.css"
  - "site/tokens.css"
  - "site/app.js"
  - "site/favicon.svg"
  - "site/apple-touch-icon.png"
branch: "fix/site-redesign"
attempt: 1
---

# Redesign the landing page and docs

## 1. Goal

Give the Specfort site a modern interface whose animation explains the product,
and make the docs quick to search and read on any device. For developers
deciding whether to install Specfort, and for users looking something up.

## 2. Requirements (verbatim)

- R1. "redesign the landing page and docs to modurn ui and ux, pay attention to details make some animation" (source: user, in chat, 2026-12-24)
- R2. "change favicon please make it modern please" (source: user, in chat, 2026-12-24, after the first build)

## 3. Scope

**In:** layout, styles, motion and interaction of both pages; shorter landing
copy; fixes for the problems below.

Problems in the current site:
- Light theme: accent text `#00a7c8` on `#fbfbf8` is 2.75:1; AA needs 4.5:1.
- Docs search only filters the sidebar, and at 900 px and below there is no search at all.
- At 820 px and below, the header section links disappear with no replacement.
- The landing terminal says "Specfort 1.0.0"; the package is 1.5.0.
- The looping animations have no pause control.

**Out:** the wordmark and cyan accent; the meaning of the docs text;
new pages; a framework or build step; `vercel.json`; deployment.

## 4. Behavior: acceptance criteria

| ID | Criterion | Covers | Verified by |
|---|---|---|---|
| AC1 | THE SYSTEM SHALL keep every existing `id` that is a link target on both pages, so old deep links still work | R1 | script comparing ids with `main` |
| AC2 | THE SYSTEM SHALL keep all 18 docs sections with their commands, tables and code blocks unchanged | R1 | script comparing `pre`/`table` text with `main` |
| AC3 | WHEN the init output is shown THE SYSTEM SHALL match real output of the current version | R1 | run the CLI, compare |
| AC4 | IF JavaScript is disabled THEN THE SYSTEM SHALL still show all landing and docs text | R1 | browser, JS off |
| AC5 | THE SYSTEM SHALL use one new mark for the browser tab and the home-screen icon, legible at 16 px on light and dark tabs | R2 | viewed at 16, 32 and 180 px |
| UI1 | WHEN the landing page loads THE SYSTEM SHALL play the gate line: three features move through seven gates, one is turned back at Secure, then passes | R1 | browser |
| UI2 | WHEN the user presses "Pause animation" THE SYSTEM SHALL stop it, and WHEN the diagram is off screen or the tab is hidden THE SYSTEM SHALL pause it | R1 | browser |
| UI3 | WHILE reduced motion is requested THE SYSTEM SHALL show a complete still diagram and no movement | R1 | emulated media |
| UI4 | WHEN the user presses Cmd/Ctrl+K, or `/` outside a field, in the docs THE SYSTEM SHALL open search with focus in the input | R1 | browser |
| UI5 | WHEN the user types a query THE SYSTEM SHALL list matching headings with a text excerpt; arrows move, Enter opens, Esc closes and returns focus | R1 | browser |
| UI6 | IF nothing matches THEN THE SYSTEM SHALL show "No results for “<query>”. Try a command name, such as /forge." | R1 | browser |
| UI7 | WHILE the reader scrolls the docs THE SYSTEM SHALL mark the current section in the sidebar and the current heading in "On this page" | R1 | browser |
| UI8 | WHEN the viewport is 375 px wide THE SYSTEM SHALL offer every nav link and docs search from the header, with no horizontal page scroll | R1 | browser, 375/768/1440 |
| UI9 | THE SYSTEM SHALL meet AA contrast (4.5:1 text, 3:1 UI) in both themes | R1 | computed ratios |

### State coverage

| State | What the user sees |
|---|---|
| Loading | Static HTML, readable before scripts run |
| Empty search | The section list, grouped as in the sidebar |
| Success | Results; "Copied" after copying |
| Validation error | n/a: no forms |
| Denied / not found | No results: UI6. No access control on this site |
| Unexpected error | Clipboard blocked: code is selected and the button says "Press Cmd/Ctrl+C" |

## 5. Security

**Risk:** low. Public static pages with no accounts, server code or personal data.

**Entry points:** docs search input and URL hash (anonymous, client only);
`localStorage.theme`. **Authorization:** n/a, everything is public.

- SR1. Search text and the URL hash reach the page only through `textContent`
  and `getElementById`, never `innerHTML` or a selector string. *Done when:* AB1 and AB2 pass.
- SR2. No new third-party origin; Google Fonts stays the only one. *Done when:* the network log shows no other.

| ID | Misuse | Required outcome | Test |
|---|---|---|---|
| AB1 | Search for `<img src=x onerror=alert(1)>` | Shown as plain text, no element created | browser script |
| AB2 | Open `/docs#"><script>` | Page loads normally, no error | browser script |
| AB3 | `localStorage.theme` holds junk | A valid theme is used | browser script |

Threat model: not required (low risk).

## 6. Design

See `ui.md`. Shared styles stay in `style.css`, shared behavior in `app.js`,
page-only code in each page. **New dependencies:** none; CSS and plain
JavaScript cover all of the motion.

## 7. Build steps

- [x] **S1 Foundation:** tokens, header, mobile menu, buttons, code blocks, footer. *Done when:* UI9 holds and both pages share them.
- [x] **S2 Landing:** gate line, then the sections in ui.md. *Done when:* UI1, UI2, UI3, AC3 hold.
- [x] **S3 Docs:** three-column layout, search, "On this page". *Done when:* UI4 to UI7, AC1, AC2 hold.
- [x] **S4 Polish:** 375/768/1440, both themes, keyboard, JS off. *Done when:* UI8, AC4 hold.
- [x] **S6 Favicon:** new SVG and 180 px PNG. *Done when:* AC5 holds.
- [x] **S5 Security tests:** AB1 to AB3. *Done when:* all pass, with results in review.md.

## 8. Test plan

- Browser scripts and screenshots at 375/768/1440 in both themes.
- `node scripts/factory.mjs ui-lint`, `scan`, and `npm test`.
- Try it: open `/`, watch 3-projects get turned back, open `/docs`, press Cmd+K, type "stale".

## 9. Notes for the build

`factory/context/design-system.md` is still the empty template, so the tokens in
`site/style.css` are the source of truth. That file is not changed here because
it is the template Specfort installs into users' projects.

The docs sidebar and the landing stack table are written by JavaScript today; AC4
means both move into the HTML.

Fence: `site/tokens.css` was added during the build (/forge §4). No other item
holds it, and a file with that name is where `ui-lint` allows raw values.

The favicon was added on 2026-12-24 at the user's request (R2, AC5, S6), after the
first build and before landing.

## 10. Open questions

None. Direction A (gate line) chosen by the user on 2026-12-24.

---
**Spec critic:** same-session · 3 findings: 0 dropped / 3 fixed (section count, accent contrast, JS-off content) / 0 need you
**Spec score:** 10/10
**Design score:** 11/12 (ui.md, plan only; the built UI is scored again)
**Approved by user:** 2026-12-24, in chat: "yes, approve the spec with the gate line direction"
