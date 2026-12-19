# Security Standards

The baseline every spec, build and audit is held to. Controls are tagged with
the OWASP ASVS 5.0 chapter they come from (V-numbers) so findings can cite them.
`factory/config.json → security.asvsLevel` sets the target level (default 2).

A control applies only where its boundary exists in this project. "Not
applicable" is a valid answer in a spec — but it must be stated, with a reason.

These rules are stack-neutral. How each one is done with the framework and
libraries this project actually installed (which guard, validator, ORM call,
escaping helper, secure storage) is written by `/onboard` in "This project" at
the end of this file. Specs and audits cite the S-number: `S3`.

## S1. Risk triage (used by `/spec`)

Answer these for every work item. Any **yes** in group A makes the item
**high** risk; any yes in group B makes it at least **medium**; otherwise **low**.

**A — high:** auth, sessions, password/MFA/reset flows · authorization or roles ·
payments or money · file upload/download or path handling · executing commands,
templates, or user-supplied code/regex · webhooks or server-side fetch of
user-supplied URLs · secrets, keys or crypto · cross-tenant/shared data ·
admin features · deleting data in bulk · personal data export.

**B — medium:** new or changed API route/server action · new DB table/column ·
user-controlled text rendered anywhere · new third-party service or dependency ·
email/SMS sending · rate-sensitive endpoints (search, sign-up, contact).

Risk decides the gates: medium/high → threat model; high → independent review.

## S2. Authentication (ASVS V6, V7)

- Use the project's established auth library or provider; never hand-roll
  password hashing, session tokens or JWT verification.
- Passwords: min 8 chars (15 without MFA at L2+), max ≥ 64, no composition
  rules, checked against a breached-password list where available; hashed with
  argon2id / bcrypt (cost ≥ 12) / scrypt.
- Sessions: `HttpOnly`, `Secure`, `SameSite=Lax` (or `Strict`) cookies; rotate on
  sign-in and privilege change; invalidate on sign-out and password change;
  absolute + idle timeout.
- Sign-in, sign-up, reset and OTP endpoints are rate-limited and give the same
  response for "no such user" and "wrong password".
- Reset/verification tokens: random ≥ 128 bits, single-use, expire ≤ 1 h,
  stored hashed.

## S3. Authorization (ASVS V8)

- **Every** server entry point (route, controller, server action, resolver,
  RPC/IPC handler, queue job, cron) re-checks authorization on the server. UI
  hiding is not access control, and a mobile/desktop/SPA client is never a
  security boundary. Backend-as-a-service rules (Firebase Rules, Supabase RLS)
  count as server code and need tests.
- The acting user comes from the verified session only — never from the body,
  query, header or URL.
- Object access is **owner-scoped in the query** (`… WHERE id = ? AND owner_id = ?`,
  or the ORM equivalent), not "fetch then compare". Missing or not-yours both return 404 (or the
  project's chosen code) so IDs can't be probed.
- Deny by default. Roles and permissions come from an explicit matrix in the spec.
- Mass assignment: map allowed fields explicitly (DTOs, permitted params,
  fillable lists); never bind a request body straight into a model.

## S4. Input, output and injection (ASVS V1, V2)

- Validate every untrusted input at the trust boundary with the stack's schema
  tool: type, length, range, format, allowed values. Reject, don't "clean".
  Client-side validation is UX only.
- Database: ORM/query builder or parameterized queries only. No SQL built by
  string concatenation or interpolation with user data.
- Rendering: rely on framework escaping. Raw-HTML sinks (e.g.
  `dangerouslySetInnerHTML`, `v-html`, `{!! !!}`, `|safe`, `html_safe`,
  `template.HTML`, `Html.Raw`) only through a sanitizer and with a spec line saying why.
- No user input in eval-like calls, shell command strings, template
  compilation, deserializers of untrusted formats (pickle, PHP `unserialize`,
  unsafe YAML), unbounded regexes, or file paths without normalization +
  allow-listed base directory.
- Server-side fetch of user URLs: allow-list hosts, block private/link-local IP
  ranges after DNS resolution, no redirects to them, timeout + size limit (SSRF).
- Redirects: only to relative paths or allow-listed hosts.

## S5. Web platform (ASVS V3, V4)

- State-changing requests are protected against CSRF (SameSite cookies +
  framework token or Origin check). GET never changes state.
- Security headers: CSP (no `unsafe-inline` scripts where feasible),
  `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: strict-origin-when-cross-origin`, frame-ancestors/`X-Frame-Options`.
- CORS: explicit origin allow-list; never `*` with credentials.
- Uploads: size limit, content-type sniffed server-side, random stored name,
  served from a separate origin or with `Content-Disposition: attachment`.

## S6. Data protection and privacy (ASVS V14)

- Classify every new field in the spec: public / internal / personal / secret / payment.
- API responses return explicit DTOs/selects, never whole DB rows (no
  `passwordHash`, tokens, internal flags leaking).
- Personal data: collect only what the feature needs; state retention and deletion.
- Never log secrets, tokens, passwords, full card numbers, or request bodies of
  auth endpoints. Redact by default.

## S7. Secrets and configuration (ASVS V13)

- Secrets only in environment variables / secret manager. Never in code,
  fixtures, tests, specs, commit messages, client-exposed env vars
  (`NEXT_PUBLIC_`, `VITE_`, `EXPO_PUBLIC_`, …), or anything shipped in a
  mobile/desktop/SPA bundle (assume it is public).
- Mobile/desktop: tokens in the OS secure store (Keychain/Keystore), never plain
  preferences or files. Signing keys never in the repo.
- `.env*` files (except `.env.example` with placeholders) are git-ignored.
  Agents may not read them (enforced by `.claude/settings.json` + hooks).
- Validate required env vars at startup; fail closed.

## S8. Errors, logging, abuse (ASVS V16)

- Users see generic errors; details go to server logs with a correlation ID.
- Security events are logged: sign-in success/failure, permission denied,
  password/email change, admin actions, bulk deletes.
- Expensive or abusable endpoints have rate limits and request-size limits.

## S9. Dependencies and supply chain (ASVS V15)

- New dependency → justification in the spec (see AGENTS.md). Prefer none.
- Lockfile committed; CI installs in locked mode (the root's `install` in `factory/stack.json`).
- No install/build scripts from new packages without review.
- `security.auditCommand` (set by `detect --apply` from the lockfiles present) passes, or every
  remaining advisory has a recorded, user-accepted finding.

## S10. Business logic and concurrency

- Money and counters: integer minor units, server-side computation, DB
  transactions or atomic updates; idempotency keys on payment/webhook handlers.
- Webhooks: verify signatures with the provider's SDK, reject replays (timestamp + ID).
- Destructive actions: confirmation in UI, soft-delete or backup path where the
  plan requires it, authorization re-checked inside the transaction.

## Severity scale (used by `/secure`, `/review`)

- **P0** — exploitable now: auth bypass, IDOR, injection, secret exposure, data loss.
- **P1** — missing control on an established boundary, broken contract, likely bug.
- **P2** — defence-in-depth gap or maintainability risk worth fixing before ship.
- **P3** — hardening idea or cleanup.

P0 and P1 block `/ship`. Only the user can accept a P0/P1, in chat, and the
acceptance is recorded with their words and date in the item's `findings.md`.

## This project

<!-- /onboard fills this for the frameworks and libraries really installed
     (factory/stack.json → dependencies): for each S-number that applies, the
     exact mechanism used here (auth middleware/guard, validation library, ORM
     calls, escaping helpers and raw-HTML sinks to avoid, secure storage, CSRF,
     rate limiting), plus the classic mistakes of those libraries. -->
