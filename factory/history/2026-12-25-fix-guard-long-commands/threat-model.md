# Threat model: limit very long commands in guard-bash

## Data flow

```
[agent, possibly steered by a web page] --command--> [guard-bash] --allow/ask/block--> [shell]
                                                          |
                                          hook time limit: a late answer may not block
```

Trust boundary crossed: from agent output nobody has checked to the user's shell.

## STRIDE

| # | Element | Threat (STRIDE letter) | Scenario | Likelihood | Impact | Mitigation | Spec link |
|---|---|---|---|---|---|---|---|
| T1 | guard-bash | D: Denial of service | A crafted command keeps the guard busy past the hook time limit, and then runs | L | H | Length limit and a one-pass path check | AC1, AC4, AB3 |
| T2 | Length limit | E: Elevation of privilege | Padding turns a block into a question the user approves by habit | M | H | Block over the limit, never ask | AC1, AB1 |
| T3 | Path check | T: Tampering | The faster pattern misses a guard file that the old one found | L | H | Compare both on generated paths | SR2 |

## Residual risk

Older patterns still slow down with length: the slowest text found takes about 2.2 s at the limit (F-02). Large patches sent to
the edit tool go through `guard-files`, which this item does not change. The rare shell forms
listed in earlier findings stay as they are.
