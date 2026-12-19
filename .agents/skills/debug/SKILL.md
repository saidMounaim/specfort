---
name: debug
description: Reproduce and isolate a failure without editing product code — collect evidence, narrow to a root cause, and hand off to /fix or /build. Use for /debug, "it's broken", "why does X fail", failing tests or errors with an unclear cause.
---

# debug — evidence first

Do not edit product code. Temporary scripts go in a scratch folder outside the
repo and are deleted at the end.

1. Reproduce: the exact command, request or steps; capture the error output
   (redact tokens, cookies and personal data before showing it).
2. Narrow: recent commits (`git log -p` on suspect files), the failing code
   path, inputs and state. Form at most 3 hypotheses and test each with the
   cheapest observation.
3. Root cause: file:line, why it happens, and whether it is a security issue
   (data leak, authZ, injection → treat as P0/P1).
4. Hand off: if the cause is inside an in-flight item's fence, record it as a
   finding on that item and suggest `/build <id>`; otherwise suggest `/fix` with
   a one-paragraph summary ready to paste.
