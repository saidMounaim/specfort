# Spec score rubric (0–10)

One point each; a point that cannot apply to a low-risk short spec counts as met. A spec needs **8+** before it goes to the user for approval.

1. **Traceable** — every applicable requirements-source line and decision is
   copied verbatim and covered by an AC with the same literal values.
2. **Testable** — every AC is an EARS sentence with an ID and a verification method.
3. **Complete states** — loading, empty, success, validation error,
   denied/not-found and unexpected error are all defined for each UI surface.
4. **Risk right** — S1 triage answered; `risk:` matches it.
5. **Entry points known** — every new/changed route, action or job is listed
   with its AuthN and input schema.
6. **Authorization explicit** — matrix includes "other user"; ownership rule is
   written as the actual query shape.
7. **Abuse covered** — unauthenticated, cross-user and malformed-input abuse
   cases exist, plus feature-specific ones; each has a test.
8. **Fenced** — `touches:` is complete, narrow, and lists hot files explicitly.
9. **Buildable steps** — 3–8 ordered steps, each small, each with an observable
   Done-when that cites AC/SR/AB ids; final step is security tests.
10. **No guesses** — no invented limits/roles/money/destructive rules; open
    product decisions are listed as Open questions; new deps justified or none.
