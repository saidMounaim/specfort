# Spec interview — how to ask few, sharp questions

Ask only what changes the build. Each question should have concrete options the
user can pick in seconds, with your recommended option first.

## Where good questions come from

Scan the targets for these gaps, in this order:

1. **Ownership & sharing** — who owns the object? Can it be shared, transferred,
   seen by admins? (decides the authorization matrix)
2. **Limits** — lengths, counts, sizes, rates, file types. ("Project name: 1–60
   chars, unique per user?")
3. **Destructive behavior** — hard vs soft delete, cascade, undo window, who can delete.
4. **Identity edge cases** — unverified email, deleted user, concurrent sessions.
5. **Money & counters** — currency, rounding, tax, refunds, idempotency.
6. **Data sensitivity & retention** — personal data collected, how long kept, export.
7. **External services** — which provider, sandbox vs live keys, webhook needs.
8. **Empty & error UX** — only when the plan says nothing and it is user-visible.

## Good vs weak

Weak: "How should projects work?"
Good: "When a user deletes a project that has invoices: (a) block until invoices
are deleted — recommended, (b) delete everything after a typed confirmation,
(c) soft-delete for 30 days."

Weak: "Any security requirements?"
Good: "Can an admin view other users' invoices? (a) No — recommended, (b) read-only, (c) full access, logged."

## Don't ask

- Things the repo already answers (existing patterns, libraries, naming).
- Internal implementation choices with no user-visible, data, security or cost effect.
- More than 4 questions in a round. Batch across all targets.
