# Threat model: the guard tells a normal push from a force-push

## Data flow

```
[agent, possibly steered by a web page or file] --command text--> [guard-bash.mjs]
   --block--> stops
   --ask----> [user decides]
   --allow--> [shell] --> [GitHub history]
```

Trust boundary crossed: from command text nobody has checked to a shell holding
the user's Git credentials.

## STRIDE

| # | Element | Threat (STRIDE letter) | Scenario | Likelihood | Impact | Mitigation | Spec link |
|---|---|---|---|---|---|---|---|
| T1 | Push check | T: Tampering | A force-push is written so the guard reads it as normal (`-uf`, `"+main"`, `git -C`) and overwrites history | M | H | Compare words after removing quotes; skip git's own options | SR1, AB1, AC3 |
| T2 | Push check | E: Elevation of privilege | The push hides inside another command or a heredoc | M | H | Check nested commands, quoted text and heredoc bodies | SR2, AB2 |
| T3 | Shell reader | E: Elevation of privilege | Broken or very deep input crashes the hook; Claude Code runs the command when a hook crashes | L | H | Catch every error and use the strict rule | SR3, AB3 |
| T4 | Shell reader | D: Denial of service | A long command makes the check hang until the hook times out | L | H | One pass over the text, no nested patterns | SR4, AB4 |
| T5 | User | R: Repudiation | False alarms teach people to work around the guard | H | M | Normal pushes ask instead of blocking | AC1, AC2 |

## Residual risk

The guard reads text, so it can't see through variables, aliases or script files.
Those keep today's result. Branch protection on GitHub is the real barrier against
a force-push; this guard is a safety net in front of it.
