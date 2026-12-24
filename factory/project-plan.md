# Project Plan

**Requirements source:** none
<!-- Path to your own PRD/spec (Markdown or text) from the project root, e.g. docs/prd.md.
     Specs copy matching lines from it word for word. "none" means there is no PRD. -->

## Product

What it is, the problem, and who it is for.

## Users and roles

Every kind of user and what each may do. This feeds every spec's authorization matrix.

| Role | Can | Cannot |
|---|---|---|
| Visitor | see marketing pages, sign up | see any user data |
| User | manage their own data | see or change another user's data |
| Admin | … | … |

## Data

Main entities, who owns each, and how sensitive it is.

| Entity | Owner | Sensitivity (public / internal / personal / secret / payment) |
|---|---|---|

## Stack and deployment

Framework, database, auth provider, hosting, third-party services.

## Threats

- **Who might attack or misuse this:** …
- **What would hurt most** if it leaked, broke or was lost: …
- **Risks accepted for now**, and why: …

## Security and compliance

Anything you already know: regulations (GDPR, …), required auth (MFA, SSO),
data residency, retention, audit-log needs. Write "none known" if none.

## Out of scope

What this product will not do (for now).
