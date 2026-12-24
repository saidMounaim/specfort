---
name: design
description: Great UI/UX with no AI slop. /design system creates the project's design direction, tokens and component inventory once. /design <ids…> writes a UX spec (flow, wireframes, every state, final microcopy, a11y, UI acceptance criteria) for user-facing work items. /design review <id> runs the UI critique on built UI in the main session. Use for design, UI, UX, "make it look good", "no AI slop", a design system, or wireframes.
disable-model-invocation: true
---

# design — UI/UX that has a point of view

Always read `reference/anti-slop.md` and `reference/ux-checklist.md` before
designing anything. If the user has a design skill installed (for example
Hallmark) or a design system in the repo or in Figma, that is the source of
truth: adapt to it instead of inventing a new look.

## /design system (once per project, before the first UI feature)

1. **Look first.** Read existing styles, the Tailwind/CSS config, the component
   folder and 2–3 real screens. Inventory what already exists. Never replace a
   working system without asking.
2. **Interview, one round (≤4 questions)**, with concrete options and your
   recommendation first:
   - 2–3 real products whose *feel* fits, and what to take from each
   - personality in 3 words, and the opposite of it
   - density (tool for daily use → compact; occasional use → comfortable)
   - brand givens (accent color, font, logo), light/dark
3. **Write the direction.** Fill §1 of `factory/context/design-system.md` with
   one clear design idea. Propose **two** distinct directions in a few lines
   each (type pairing, color logic, layout attitude) and let the user pick.
   Don't average them.
4. **Tokens in code.** Write them where the installed UI stack expects them
   (check the root's `dependencies` in `factory/stack.json`): CSS custom
   properties / Tailwind theme (web), `ThemeData` + `ThemeExtension` (Flutter),
   `ui/theme` (Compose), `ResourceDictionary` (MAUI). Token files named
   `tokens.*`, `theme.*`, `globals.css`, `tailwind.config.*` or inside a
   `theme/`/`tokens/` folder are found automatically; otherwise add the path to
   `factory/config.json → ui.tokenFiles`, so `ui-lint` allows raw values only there. Include: color roles with light+dark, type
   scale, space, radius, elevation, motion. Check every text/background pair
   for AA contrast and list the ratios. One accent color.
5. **Components.** Fill the component inventory in §3 of `design-system.md`:
   what exists, what's missing, and the states each primitive needs (Button,
   Field, Dialog, EmptyState, ErrorState, Skeleton). Write it down only. Missing
   primitives are built later by the first UI feature that needs them, inside
   its own spec.
6. **Check once and stop.** Run `node scripts/factory.mjs ui-lint` on the token
   files, fix what it reports, then tell the user what you wrote and stop.

**Scope.** `/design system` only writes `factory/context/design-system.md`
and the token files. It never creates a work item and never starts `/fix`,
`/spec`, `/build`, `/implement`, `/verify`, `/secure`, `/review` or any subagent.
A dev-only preview page of every token and component is made only if the user
asks for one.

## /design <ids…> (per feature, called by /spec for `ui: true` items)

For each item, one after another in the current session (no subagent per item):

1. Read the item's spec, `design-system.md`, the screens next to this feature
   in the app, and the requirements source for copy.
2. Write `factory/work/<item>/ui.md` from the template:
   - **one design idea** for the feature, and the user's job
   - flow diagram; ASCII wireframes per screen, desktop plus the mobile difference
   - components used (existing first); any new component with a reason
   - **every state** from the UX checklist, with final copy
   - interactions, motion (with reduced-motion), keyboard and a11y notes
   - complete microcopy (no slop words, sentence case, verb + object buttons)
   - `UI#` acceptance criteria (EARS), observable and testable
3. Copy the `UI#` criteria into spec §4, add any new component paths to
   `touches:`, and add a UI build step before the security-tests step
   ("Build screens per ui.md; Done when UI1–UIn pass at 375/768/1440").
4. **Self-critique against the rubric below.** Fix anything under 10/12, then
   write the score at the bottom of `ui.md`.

When the visual matters a lot (landing page, onboarding, a hero screen), also
offer 2 directions as quick static HTML mockups using the real tokens, and let
the user pick before the spec is approved.

## /design review <id> (after build, called by /implement for `ui: true` items)

Follow `.claude/checks/ui-critic.md` yourself, in this session (no subagent).
Record the findings in `findings.md` (slop or a11y failures on the primary flow
are P1; polish is P2/P3) and a `## ui — pass|fail` receipt in `review.md` with
the fingerprint and screenshot paths.

Mobile and desktop: use the platform's conventions (Material 3, Apple HIG,
Fluent) as the base, and the same anti-slop and UX rules on top. Touch targets
are 48 dp / 44 pt; support dynamic type / text scaling and dark mode.

## Design rubric (12 points; 10+ to pass)

1. **One idea** — the screen has a stated design idea, and it's visible.
2. **Not generic** — passes the "cover the logo" test; zero banned patterns from anti-slop.md.
3. **Hierarchy** — one primary action per screen; the eye lands on the right thing first.
4. **System** — only tokens and inventory components; new components are justified.
5. **Type** — deliberate scale and weights; tabular numbers where numbers line up.
6. **Space & grid** — consistent rhythm from the scale; alignment is intentional.
7. **States** — loading, empty, error, denied, long content and success are all designed with copy.
8. **Forms** — labels, validation timing, error placement, focus, pending state.
9. **Accessible** — keyboard, focus visible, AA contrast, semantics, reduced motion.
10. **Responsive** — works at 375/768/1440, nothing hidden without another way to reach it.
11. **Copy** — specific, sentence case, verb + object, helpful errors, real sample content.
12. **Motion** — purposeful, fast, explains change; none where it doesn't help.
