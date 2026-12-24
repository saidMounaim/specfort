# Threat model: receipts, self-test isolation and npm package contents

## Data flow

```
[session or user] --writes--> [review.md] --parseReceipts--> [gate] --pass--> [/land asks the user]
[repo files] --"files" list--> [npm package] --> [every user's machine]
```

Trust boundaries crossed: from text anyone in the project can edit to a decision
about landing; from a private repo folder to a public package.

## STRIDE

| # | Element | Threat (STRIDE letter) | Scenario | Likelihood | Impact | Mitigation | Spec link |
|---|---|---|---|---|---|---|---|
| T1 | `parseReceipts` | T: Tampering | An empty receipt borrows the next one's fingerprint, so a check that never ran counts as passed | M | H | Parse each section by itself | SR1, AB1, AB2 |
| T2 | `gate` | T: Tampering | A missing or old fingerprint is accepted after the parser change | L | H | Compare with the current fingerprint, as today, with tests | SR2, AB3 |
| T3 | npm package | I: Information disclosure | Internal findings and specs are published with a release | H | M | Exclude them, and test the packed file list | SR3, AC5 |
| T4 | npm package | D: Denial of service | The exclusion drops a file `init` needs, so new installs break | L | M | Install from the packed file and run `doctor` | AC6 |

## Residual risk

Someone who can edit `review.md` can write a false receipt with a correct
fingerprint. That is true today and not changed here: receipts are a record, and
landing still needs the user's yes.
