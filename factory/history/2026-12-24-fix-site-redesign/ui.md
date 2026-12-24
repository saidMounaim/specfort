# UI & UX: Redesign the landing page and docs

## Design idea

The gate line: the product's pipeline is the main visual. Features travel
through seven gates, and one that fails visibly goes back. Docs use the same
gate mark to show where the reader is.

**User and job:** a developer decides within a minute whether to run
`npx specfort init`; later, they find one command or answer in the docs.

## Landing `/`

**Primary action:** copy the install command. **Secondary:** open the quickstart.

```
┌ Specfort      How it works  Security  Stacks  Docs  ◐  GitHub ┐
│ Every feature passes            You plan and approve. …       │
│ the gate.                       [$ npx specfort init    Copy] │
│ ┌ Spec  Build  Verify  UI  Secure  Review  Land ────────────┐ │
│ │ ──┃─────┃──────┃─────┃─[2-profile]┃──────┃───────┃──       │ │
│ │ ──┃─────┃──────┃─────┃[3-projects]┃ (shut)                 │ │
│ │ › F-01 [P1] another user can read this project.   [Pause] │ │
└───────────────────────────────────────────────────────────────┘
mobile: gates run top to bottom, one feature shown; links move into a menu
```

Sections after the hero, each with its own layout:
1. **The loop:** `/plan`, `/spec`, `/forge`, `/land` as tabs beside a terminal with that command's output.
2. **Worktrees:** two features and the files each may touch; an overlapping file makes the second wait.
3. **Security:** one list of actions with its outcome: blocked, asks you, or checked before landing.
4. **UI gate:** a sloppy screen and its `ui-lint` findings; choosing a finding highlights it on the screen.
5. **Stacks and agents:** the detection table, with Claude Code and Codex commands.
6. **Install, FAQ, footer.**

## Docs `/docs`

**Primary action:** search.

```
┌ Specfort docs     [ Search docs        ⌘K ]      ◐  GitHub ┐
│ START HERE      │ Install                    │ On this page │
│ ┃ Install       │ You need Node 18+ …        │ ┃ 1. Open    │
│   Quickstart    │ ┌ code ─────────── Copy ┐  │   2. Install │
└─────────────────────────────────────────────────────────────┘
below 1100 px: "On this page" is hidden, its headings stay in search
mobile: header has Search and Menu buttons
```

Search is a native `<dialog>`: heading, section name and excerpt with the match marked.

## States

| State | What shows |
|---|---|
| Search open, no text | All sections, grouped |
| No results | "No results for “<query>”. Try a command name, such as /forge." |
| Copied / blocked | "Copied" / "Press Cmd/Ctrl+C" with the code selected |
| Long code or table | Scrolls inside its own box |

## Motion

| What | Timing | Reduced motion |
|---|---|---|
| Gate opens, feature moves on | 350 ms, 900 ms | Still diagram |
| Gate shuts, feature returns to Build | 1.5 s hold | Still diagram, finding shown |
| Loop tab changes terminal output | 180 ms | Instant |
| Search dialog, mobile menu | 160 ms | Instant |
| Sidebar marker slides to the current section | 180 ms | Instant |
| Buttons, links, FAQ | 120 to 200 ms | Instant |

No fade-in on every section: motion only shows a change or a cause.

## Tokens

Keep Geist, Geist Mono, cyan `#00a7c8`, amber and coral. Change light-theme
accent text to `#006b82`. Radius 8/12/18. Shadows only on the dialog and menu.

## Accessibility

Skip link, visible focus, focus kept inside the dialog, tabs with arrow keys,
44 px touch targets. The diagram has a text description; its log is not announced.

## Microcopy

"Copy", "Copied", "Pause animation", "Play animation", "Search docs", "Menu",
"Close menu", "On this page", "Start the 10-minute quickstart".

## UI acceptance criteria

| ID | Criterion |
|---|---|
| UI1 | WHEN the landing page loads THE SYSTEM SHALL play the gate line: three features move through seven gates, one is turned back at Secure, then passes |
| UI2 | WHEN the user presses "Pause animation" THE SYSTEM SHALL stop it, and WHEN the diagram is off screen or the tab is hidden THE SYSTEM SHALL pause it |
| UI3 | WHILE reduced motion is requested THE SYSTEM SHALL show a complete still diagram and no movement |
| UI4 | WHEN the user presses Cmd/Ctrl+K, or `/` outside a field, in the docs THE SYSTEM SHALL open search with focus in the input |
| UI5 | WHEN the user types a query THE SYSTEM SHALL list matching headings with a text excerpt; arrows move, Enter opens, Esc closes and returns focus |
| UI6 | IF nothing matches THEN THE SYSTEM SHALL show "No results for “<query>”. Try a command name, such as /forge." |
| UI7 | WHILE the reader scrolls the docs THE SYSTEM SHALL mark the current section in the sidebar and the current heading in "On this page" |
| UI8 | WHEN the viewport is 375 px wide THE SYSTEM SHALL offer every nav link and docs search from the header, with no horizontal page scroll |
| UI9 | THE SYSTEM SHALL meet AA contrast (4.5:1 text, 3:1 UI) in both themes |

## Design score

11/12 self-scored; see the ui receipt in review.md for the built result.
