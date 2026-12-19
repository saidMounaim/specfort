# UI & UX — <title>

Written by `/design <id>` for items with `ui: true`. Uses only tokens and
components from `factory/context/design-system.md`. Built against by the
builder, reviewed by `ui-critic`.

## Design idea for this feature

One sentence: what this screen is *about* and the single thing that makes it
better than a generic version.

## User and job

Who is here, what they're trying to get done, and what "done" looks like for them.

## Flow

```
[Projects list] --"New project"--> [Create sheet] --save--> [Project detail]
       ^                                 |
       +-------------cancel/Esc----------+
```

## Screens

### <Screen name> — route `/…`

**Primary action:** … · **Secondary:** …

Wireframe (desktop, then the mobile difference):

```
┌──────────────────────────────────────────────┐
│ Projects                       [New project] │
│ ─────────────────────────────────────────────│
│ Name ▲          Invoices   Updated            │
│ Acme Redesign   12         2 days ago     ⋯  │
└──────────────────────────────────────────────┘
mobile: rows become stacked cards; "New project" becomes a bottom-right button
```

**Components used:** Button(primary), DataList, EmptyState … (new ones: name + why + where they'll live)

**States:**
| State | What shows | Copy |
|---|---|---|
| Loading | skeleton of 5 rows | — |
| Empty | EmptyState | "No projects yet. Projects group your invoices by client." [Create project] |
| Error | inline ErrorState + Retry | "Couldn't load projects. Check your connection and try again." |
| Denied/not found | | |
| Long content | name truncates at 1 line with a tooltip | |

**Interactions & motion:** what responds, how fast, what the reduced-motion version is.

**Keyboard & a11y:** focus order, shortcuts (if any), landmarks, announcements (`aria-live` for async results).

## Microcopy

Every label, button, placeholder, help, error and toast, in final wording.
Verbatim from the requirements source where it exists.

## UI acceptance criteria

Merged into spec §4 as `UI#` ids. Each one is observable.

| ID | Criterion |
|---|---|
| UI1 | WHEN the list is empty THE SYSTEM SHALL show the empty state with a "Create project" button that opens the create sheet |
| UI2 | WHEN the viewport is 375 px wide THE SYSTEM SHALL show rows as stacked cards with no horizontal scroll |

## Design score

<filled by the design critic: n/12 using the rubric in .claude/skills/design/SKILL.md>
