# Threat model: a gate that checks facts, guards in Codex, simpler skills

## Data flow

```
[agent, possibly steered by a web page] --tool event--> [guard hooks] --allow/ask/block--> [shell, files]
[agent] --writes--> [spec, receipts, code] --> [gate] --pass--> [user says yes] --> [main]
```

Trust boundaries crossed: from agent output nobody has checked to the user's
shell, and from a feature branch to `main`.

## STRIDE

| # | Element | Threat (STRIDE letter) | Scenario | Likelihood | Impact | Mitigation | Spec link |
|---|---|---|---|---|---|---|---|
| T1 | Gate | T: Tampering | Code outside the approved fence lands unnoticed | M | H | Compare the real diff with `touches:` | AC1 |
| T2 | Spec | T: Tampering | Criteria, risk or fence change after the user's yes | M | H | Contract hash recorded at approval | AC3, AB5 |
| T3 | Hooks in Codex | E: Elevation of privilege | "ask" is unsupported there, so the command runs | H | H | Block instead of ask | SR2, AB1 |
| T4 | Codex patches | I: Information disclosure | A patch touches `.env` in a format the guard ignores | M | H | Read every path in the patch | AB2, AB3 |
| T5 | Shell writes | T: Tampering | A redirect switches a guard off without a question | M | H | Check write targets in shell commands | AB4 |
| T6 | Review | R: Repudiation | The author approves their own high-risk work | H | M | A fresh session must sign the review receipt | AC7 |

## Residual risk

An agent with shell access can still forge files, run a script that writes
anywhere, or record an approval nobody gave. The gate and guards catch mistakes
and shortcuts. The user's yes before each merge, and branch protection on GitHub,
remain the real barriers. In Codex, hooks do nothing until the user trusts them.
The shell check follows the usual commands only: `xargs`, a script, or a copy into
the current folder can still change a guard file without a question. So can `git apply`,
`patch`, `git stash pop`, downloads and archives (`curl -o`, `wget -O`, `tar -C`, `unzip -d`), `chmod`, and an
edit through a link to a guard folder. Commands that move the default branch without a commit
or merge (`git branch -f`, `git update-ref`, `git pull`) are not noticed either. The same goes for a commit
through a Git alias, or in a folder that the same command creates first.
