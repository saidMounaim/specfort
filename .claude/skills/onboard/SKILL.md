---
name: onboard
description: Fit a freshly installed Specfort to any repository and whatever the user scaffolded or installed (any framework, any language, monorepos) — read every project root, set the real commands and the one Verify command per root, security tooling, hot files, CI, hygiene, and the project-specific coding and security rules. Use for /onboard, "set up the factory", after copying Specfort into a project (new or existing).
disable-model-invocation: true
---

# onboard — fit Specfort to any stack

Show the user what you'll change before changing it. Never read `.env` or key files.

1. **Git** — must be a Git repo with at least one commit (worktrees need it).
   Otherwise offer `git init` + an initial commit. Confirm the default branch
   and set `git.defaultBranch`.
2. **Detect** — run `node scripts/factory.mjs detect`. Specfort has no
   per-framework presets: it reads the project as it is. It finds every root
   by its manifest (monorepos included), picks the package manager from the
   lockfile that is there, lists the dependencies actually installed, and takes
   commands from the project's own scripts (package.json / composer / deno
   scripts, Makefile, justfile, Taskfile). A tool only gets a default command
   when it is installed (or ships with the language: `go test`, `cargo test`,
   `dotnet test`…). Each command shows where it came from. It writes
   `factory/stack.json`. Show the summary.
   - Check it against reality: open each root's manifest and scripts. If a
     command is wrong or missing, propose an override in
     `factory/config.json → commands` (`{ "<root>": { "verify": "…" } }`;
     `null` removes one). Never edit stack.json by hand — it is regenerated.
   - **Nothing detected** (an empty scaffold, or a toolchain with no manifest
     detect knows): ask the user how they build, lint and test — or suggest
     adding a `Makefile`/`justfile` with `test` and `verify` targets, which
     detect reads for any language — and write the answer as `commands`
     overrides. Run detect again.
3. **Apply** — with the user's yes: `node scripts/factory.mjs detect --apply`
   (merges hot files, sets the audit command from the lockfiles present, sets
   SAST to semgrep if it is installed). Then replace `AGENTS.md → Stack and commands`
   (or the same section in `factory/AGENTS.factory.md` when the project kept its own
   AGENTS.md) with one row per root: stack, main frameworks (from its
   `dependencies`), and the Verify command. If a root has no test or lint tool
   at all, say so and suggest one that fits what is installed, as a separate
   step the user approves (a new dependency). Never invent a command that
   doesn't exist.
4. **Existing app?** If there's real product code: summarize the entry points
   (routes/controllers/actions/screens), the auth setup and the data models in
   10–20 lines, and offer `/secure project` for a baseline.
5. **Standards** — from the installed dependencies and the code, fill
   `coding-standards.md → This project` (framework and version, folders, state
   management, data access, test runner, linters, conventions) and
   `security-standards.md → This project` (for each S-number that applies, the
   exact mechanism this stack uses and the classic mistakes of these
   libraries). Write only what is true of this repo. Remove the
   `factory:onboarding-required` markers you resolved.
6. **Secrets & hygiene** — run `node scripts/factory.mjs scan` and report
   (masked). Make sure `.gitignore` covers `.env*` (with `!.env.example`), key
   and signing files, `factory/board.md`, and the build
   folders of the toolchains in use; trim the template's lines for toolchains
   the project doesn't use. No tracked `.env`. `.env.example` has placeholders only.
7. **Config** — confirm `parallel.maxConcurrent` (2 to start; it is how many features may be open in worktrees at once) and review
   `hotFiles` (schema, migrations, lockfiles, root config of every root). If
   UI files or token files live somewhere detect can't guess, set
   `ui.globs` / `ui.tokenFiles`.
8. **CI** (ask) — `node scripts/factory.mjs ci` prints a workflow with one job
   per root (setup, locked install, Verify, audit) plus factory tests and the
   secret scan. Show it; on yes, `node scripts/factory.mjs ci --write`.
9. **Codex** (if the user uses it): `node scripts/factory.mjs sync`, then tell them
   to trust the project in Codex and run `/hooks` once to trust the guards.
   Until then the guards do nothing there.
10. **Self-test** — `node --test scripts/test/factory.test.mjs` must pass.
11. Summarize what changed and what's next: `/plan`, then `/design system` if
    the product has a UI.

Edits to guardrail files (settings, hooks, workflows, config) trigger a
confirmation prompt. That's expected.
