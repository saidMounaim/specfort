# Design System

<!-- factory:design-required -->
Created by `/design system`. It is the single source for every UI decision.
The build uses only these tokens and components. `ui-critic` reviews against this
file, `.claude/skills/design/reference/anti-slop.md` and `ux-checklist.md`.

## 1. Direction

- **Product personality (3 words):** …  ← e.g. "precise, calm, fast"
- **The one design idea:** …  ← e.g. "documents first: every screen looks like the paper it produces"
- **References (what to take from each):** …  ← real products, not Dribbble shots
- **Never:** …  ← project-specific anti-patterns on top of anti-slop.md
- **Density:** comfortable | compact  ·  **Primary devices:** …

## 2. Tokens

Live in code at `<path, e.g. src/styles/tokens.css or tailwind.config.ts>`. This
table mirrors them; code wins if they differ (then fix this file).

### Color roles
| Role | Light | Dark | Use |
|---|---|---|---|
| `bg` | | | page |
| `surface` / `surface-2` | | | panels / raised |
| `border` | | | dividers, inputs |
| `text` / `text-muted` | | | body / secondary (muted still ≥ 4.5:1) |
| `accent` / `accent-fg` | | | the one primary action per screen |
| `danger` / `warning` / `success` | | | status only |
| `focus` | | | focus ring (≥ 3:1 against the background) |

### Type
| Token | Font / size / line-height / weight | Use |
|---|---|---|
| `display` | | page titles (max one per screen) |
| `h1`–`h3` | | |
| `body` / `body-sm` | | |
| `mono` | | numbers, IDs, code (tabular figures) |

### Space, radius, elevation, motion
- Space scale: 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64
- Radius: `sm` … `md` … (and where each is used)
- Elevation: 0 flat · 1 raised (cards that are objects) · 2 floating (menus, dialogs)
- Motion: `fast 120ms` `base 180ms` `slow 280ms`, easing …; reduced-motion = instant or fade

## 3. Components

The inventory to reuse before building anything new. Status: ✓ exists · ◐ partial · ✗ planned.

| Component | Path | Variants | Status |
|---|---|---|---|
| Button | | primary · secondary · ghost · danger · sizes | |
| Input / Select / Textarea / Field (label + help + error) | | | |
| Dialog / Sheet | | | |
| Table / DataList | | | |
| EmptyState / ErrorState / Skeleton | | | |
| Toast | | | |

## 4. Patterns

Short rules for recurring situations: page header layout, list → detail,
create/edit forms, confirmation of destructive actions, how dates and money are
shown, empty states copy formula.

## 5. Voice

Tone in 3 lines, plus 5 real examples of good labels and error messages for this product.
