# Threat model — <title>

Written in the main session by `/spec` (`.claude/checks/threat-modeler.md`) for
medium/high-risk items. Keep it to
what this feature actually adds or changes.

## Data flow

```
[Browser] --(HTTPS, session cookie)--> [Route/Action] --(ORM)--> [DB]
                                           |
                                           +--(API key)--> [3rd-party]
```

Trust boundaries crossed: …

## STRIDE

| # | Element | Threat (STRIDE letter) | Scenario | Likelihood | Impact | Mitigation | Spec link |
|---|---|---|---|---|---|---|---|
| T1 | Route `POST /api/x` | S — Spoofing | Request forged without session | M | H | Session check first line | SR1, AB1 |
| T2 | `GET /api/x/:id` | I — Info disclosure | IDOR via sequential id | H | H | Owner-scoped query | SR2, AB2 |

Letters: **S**poofing · **T**ampering · **R**epudiation · **I**nformation
disclosure · **D**enial of service · **E**levation of privilege.

## Residual risk

What is not mitigated in this item, and why that is acceptable (or which later
build-plan item covers it). Needs the user's yes if any residual is High impact.
