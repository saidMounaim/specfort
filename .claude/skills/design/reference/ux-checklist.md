# UX checklist

Used by `/design` when writing `ui.md`, by the builder, and by `ui-critic`.
Each line is pass/fail. "n/a" needs a reason.

## Task and flow
- [ ] The primary task on each screen is obvious within 3 seconds; there is one primary action.
- [ ] The flow has the fewest steps that still prevent mistakes. Every step is justified.
- [ ] Users can always tell where they are, what just happened, and how to go back.
- [ ] Destructive actions: clear consequence text, a confirm step proportional to the damage, undo where possible.

## States (every data surface)
- [ ] Loading: a skeleton that matches the final layout, or an inline spinner for under 1 s. No layout jump when data arrives.
- [ ] Empty: explains what goes here, plus the one action that fills it.
- [ ] Error: what happened and what to do next; a retry when it makes sense; nothing the user typed is lost.
- [ ] Denied / not found: honest, and it doesn't leak whether the object exists (matches the spec's authorization rule).
- [ ] Partial / long content: long names truncate with a tooltip or wrap cleanly; there's pagination or virtualization past roughly 50 rows.
- [ ] Success: confirmed in place (toast only when the result is off-screen).

## Forms
- [ ] Every input has a visible label (placeholder is not a label) and the right `type`/`inputmode`/`autocomplete`.
- [ ] Validation runs on blur and on submit (not on every keystroke). The message appears next to the field and is linked with `aria-describedby`.
- [ ] On a failed submit, focus moves to the first invalid field; a summary appears when there are 3 or more errors.
- [ ] While pending, submit is disabled with a busy label ("Saving…"). A double submit can't create duplicates.
- [ ] Defaults are smart; optional fields are marked "optional", not required ones with `*`.

## Accessibility (WCAG 2.2 AA)
- [ ] Everything works by keyboard; focus order follows reading order; the focus ring is visible (≥ 3:1).
- [ ] Contrast: 4.5:1 for text, 3:1 for large text and UI components.
- [ ] Hit targets are at least 24×24 px (44×44 on touch-first screens).
- [ ] Semantic elements first (`button`, `a`, `nav`, `main`, `dialog`); ARIA only to fill gaps.
- [ ] Dialogs trap focus, close on Esc, and return focus to the trigger.
- [ ] Color is never the only signal; icons that carry meaning have labels.
- [ ] Respects `prefers-reduced-motion` and `prefers-color-scheme` (if dark mode is supported).

## Responsive
- [ ] Designed at 375, 768 and 1440 px. No horizontal scroll at 320 px.
- [ ] Tables become cards or get a horizontal scroll with a sticky first column on small screens. Content is never hidden without another way to reach it.

## Content
- [ ] Sentence case; verb + object buttons; no slop words (see anti-slop.md).
- [ ] Numbers, dates and currency are formatted for the user's locale; units are shown.
- [ ] Copy comes from the requirements source verbatim where it exists.

## Performance (as the user feels it)
- [ ] Interactions respond within 100 ms (optimistic UI where safe and reversible).
- [ ] Images have width/height set; fonts don't cause layout shift; above-the-fold content isn't blocked by client JavaScript.
