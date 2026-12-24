---
name: secure
description: Adversarial security review of one work item's branch, or of the whole project with /secure project. Secret scan, dependency audit, SAST if configured, and a hunt for IDOR, injection, authorization gaps and data leaks with file:line evidence. Records findings and a fingerprinted receipt. Use for /secure, security review, audit security, "is this safe".
disable-model-invocation: true
---

# secure: the security gate

Switch roles: you attack the work, you don't defend it. During the audit edit no
product code, install nothing and send no data anywhere.

`/secure <id>` checks one item's branch. `/secure project` checks everything (end of this file).

## 1. Read

Find the item and worktree (`node scripts/factory.mjs board`); verify should
have passed first. Then read, unless already loaded in this session:
- `spec.md` §5 and `threat-model.md`
- `factory/context/security-standards.md` with "This project", and the touched
  roots' `dependencies` in `factory/stack.json`: apply the classic mistakes of
  exactly those libraries
- the full diff, `git diff $(git merge-base <default branch> HEAD)`, and the
  code around every changed entry point (callers, middleware, auth, schema).

## 2. Run (keep the exact result lines; never repeat one on the same fingerprint)

- `node scripts/factory.mjs scan`
- `security.auditCommand` and, if set, `security.sastCommand` from `factory/config.json`
- a manifest or lockfile changed: check each added package for typosquats,
  install scripts, licence and maintenance.

## 3. Hunt, for every changed entry point

1. **AuthN**: reachable without a session? Checked on the server before any work?
2. **AuthZ**: actor taken from the session? Queries owner-scoped? Try the IDOR:
   user B with user A's id. Role checks deny by default?
3. **Input**: schema validation at the boundary? Mass assignment? Arrays or
   objects where strings are expected? Size limits?
4. **Injection**: raw SQL, `$queryRawUnsafe`, string-built queries, shell,
   `eval`, template compile, paths from user input, regex DoS.
5. **Output**: XSS sinks (`dangerouslySetInnerHTML`, `innerHTML`, `href` with
   `javascript:`), whole rows returned, stack traces to users, secrets in logs.
6. **Web**: CSRF on state-changing routes, open redirect, SSRF, CORS, headers, cookie flags.
7. **Logic**: races, non-atomic money or counter updates, missing idempotency,
   webhook signature and replay, destructive action without a re-check.
8. **Secrets and config**: hard-coded keys, client-exposed secrets, env not validated.
9. **Spec**: every SR and AB implemented and tested?

Report only what you can tie to a concrete code path. Open the file:line of
every P0/P1 before recording it; drop what isn't real, and say why you
downgraded something.

## 4. Record

- `findings.md`: next `F-xx`, with Rule, Where, Exploit (one concrete request),
  Fix, and the regression Test that would have caught it.
- `review.md`: `## secure — pass|fail` in the template's format with the tool
  result lines and what you checked and found clean. Fail if any P0/P1 is open
  or a required tool did not run.
- Mark a `fixed` finding `closed` only after you confirmed the fix and its test.

Pass: high risk → `set <id> reviewing` and suggest `/review <id>` in a fresh
session; otherwise `set <id> ready` and suggest `/complete`. Fail:
`set <id> building` and suggest `/build <id>`.

**Re-check after a repair:** confirm each listed finding, review only
`git diff <last reviewed commit>..HEAD` and the code it touches, and run the
tools again. Write `Scope: delta` in the receipt.

Only the user can accept a P0/P1, in chat, for that finding. Record it as
`accepted` with their words and the date. Never downgrade one to get an item through.

## Project mode

The same audit on the whole repo, in this order: auth and sessions, every
route/action/controller, data access, files and URLs, config and headers,
dependencies. Write `factory/security-baseline.md` (ids `B-xx`, plus "top 5 to
fix") and offer to turn the P0/P1 items into `/fix` work items.
