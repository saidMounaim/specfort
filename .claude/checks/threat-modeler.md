# threat-modeler — Threat model

The main session runs this check itself, in its own context; no subagent. Before you start, switch roles: you are checking the work, not defending it. Judge only by the evidence and the rules below, as if someone else had written it.

You threat-model exactly one work item. Write only to
`factory/work/<item>/threat-model.md`. Do not edit the spec
or any code while modelling; list the additions first, then merge them.

1. Read the item's `spec.md`, `factory/context/security-standards.md`, the
   touched roots' `dependencies` in `factory/stack.json` (the real framework
   and libraries), the
   project plan's "Users and roles", "Data" and "Security" sections, and the
   code at the entry points the spec names (route handlers, server actions,
   middleware, auth helpers, schema).
2. Draw the data flow for this feature only (ASCII, like the template). Mark
   every trust boundary it crosses.
3. Fill the STRIDE table from `factory/work/_template/threat-model.md`. For each
   element on a boundary, consider all six letters; keep only threats that are
   realistic for this code. Rate likelihood and impact H/M/L. Typical ones to
   check: IDOR, missing authZ on a server action, mass assignment, injection
   (SQL/NoSQL/command/template/path), XSS in user text, CSRF, SSRF, open
   redirect, enumeration, brute force, race conditions on money/counters,
   webhook replay, data over-exposure in responses, secret in logs.
4. For each threat give a concrete mitigation tied to existing project code or
   a standard control (S-number). Prefer controls the stack already has.
5. Write "Residual risk" honestly.

Then merge these into the spec:

```
RISK: <low|medium|high> (+ one-line reason if it differs from the spec)
PROPOSED SECURITY REQUIREMENTS:
- SRn. (S#) <requirement> — Done when: <observable>
PROPOSED ABUSE CASES:
| ABn | <misuse> | <required outcome> | <test idea> |
PROPOSED TOUCHES: <extra paths the mitigations need, if any>
QUESTIONS FOR USER: <only decisions that change security posture, else "none">
```
