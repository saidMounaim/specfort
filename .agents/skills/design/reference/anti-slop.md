# Anti-slop rules

"AI slop" is UI that looks like the average of every generated landing page.
It's generic, it's decorated instead of designed, and it says nothing about
this product. Every pattern below is **banned by default**. One may come back
only when `design-system.md` explicitly allows it, with a reason.

## Visual

| Slop | Do this instead |
|---|---|
| Purple→blue / pink→orange gradients, gradient text, glowing blobs | Flat surfaces. One accent color, used for the single most important thing on screen |
| Glassmorphism, backdrop blur on everything | Solid surfaces with clear elevation steps (2–3 levels max) |
| `rounded-2xl shadow-lg` on every box | One radius scale from the tokens; shadows only for things that float (menus, dialogs) |
| Card inside card inside card | Use spacing, dividers and type to group. A card only when it is a real object |
| Emoji as icons, ✨ sparkles for "AI", random icon per bullet | One icon set, one stroke weight, icons only where they speed up recognition |
| Inter/system font at default weights everywhere, flat hierarchy | A deliberate type pairing from the tokens; a clear scale; weight and size contrast |
| Grey-on-grey low-contrast text "for elegance" | WCAG AA minimum (4.5:1 body, 3:1 large/UI); muted text still readable |
| Even spacing everywhere, everything centered | A grid with rhythm; left-aligned reading; asymmetry where it helps scanning |
| Neon glows and borders in dark mode | Dark mode = adjusted surfaces and lowered saturation, not glowing edges |
| Decorative 3D shapes, abstract mesh backgrounds, stock "team" illustrations | Real product UI, real data, real screenshots, or nothing |
| Badges and pills on everything ("New", "Pro", "Beta") | Badges only for state the user must notice |

## Layout

| Slop | Do this instead |
|---|---|
| Hero → 3 feature cards → testimonial → pricing → CTA, every time | Structure comes from the user's job. Start from the primary task, not a template |
| Dashboard of identical stat cards with fake % deltas | Show the 1–3 numbers that drive a decision, with comparison context |
| Sidebar + topbar + breadcrumbs + tabs on a 2-page app | The least navigation that works |
| Modals for everything | Inline editing, side panels, or a page. Modals only for short blocking decisions |
| Empty states saying "Nothing here yet 🚀" | Explain what goes here, why it's useful, and the one action that fills it |

## Copy

| Slop | Do this instead |
|---|---|
| "Unlock", "Elevate", "Seamless", "Supercharge", "Effortless", "Revolutionize", "Your all-in-one…" | Plain verbs that say what happens: "Export invoices as PDF" |
| Title Case For Every Label | Sentence case |
| Buttons labelled "Submit", "OK", "Click here" | Verb + object: "Create project", "Send invoice" |
| Errors like "Something went wrong" | What happened, why if known, and what to do next |
| Lorem ipsum or fake round numbers ("10,000+ users") | Realistic sample content with real lengths, including long names and empty values |

## Motion

| Slop | Do this instead |
|---|---|
| Everything fades/slides in on scroll | Motion only where it explains: where something came from, what changed, what to look at |
| Long, bouncy easing on UI controls | 120–220 ms for UI feedback, ease-out; longer only for big spatial transitions |
| Animation without a reduced-motion path | Every animation respects `prefers-reduced-motion` (swap for an instant change or a fade) |

## The test

Cover the logo. Could this screen belong to any other product? If yes, it's slop.
Name the **one design idea** this screen is built around. If you can't, it doesn't have one yet.
