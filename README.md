# Specfort

**Every feature passes the gate.** Spec-first, security-first software factory for Claude Code & Codex.

A spec-first, **security-first**, **stack-agnostic** workflow for Claude Code
(and Codex) that runs **several features** — each in its own Git worktree, behind
the same gates — **all in one session, with no subagents**. Derived from [AI Blueprint](https://github.com/aiblueprinthq/ai-blueprint) (MIT).

```
/plan ─▶ /spec 3 4 7 ─▶ you approve ─▶ /forge (one feature per session) ─▶ /land
          │                            │  1. feature 3 ▸ build ▸ verify ▸ secure ─┐
          ├ interview (≤4 questions)   │  2. feature 4 ▸ build ▸ verify ▸ secure ─┼▶ merge queue
          ├ critique (same session)    │  3. feature 7 ▸ build ▸ verify ▸ secure ▸ review ─┘  (asks per merge)
          └ threat model (risky)       └ one worktree + branch each, file fences, no overlaps
```

## What's different from AI Blueprint

| | AI Blueprint | Specfort |
|---|---|---|
| Work in flight | one `current-feature.md` per checkout | a folder per item in `factory/work/`, many at once |
| Parallelism | manual clones/worktrees | `/forge` schedules by `needs:` + `touches:` fences, creates worktrees, builds and checks each feature in the main session (no subagents), `/land` merge queue |
| Spec | goal, steps, done-when | + EARS acceptance criteria, state table, risk triage, auth matrix, abuse cases, file fence, 10-point rubric, always-on critic |
| Security | optional audit lens | mandatory `/secure` gate, STRIDE threat model for medium/high risk, independent review for high risk, secret scan, dependency audit |
| UI/UX | — | `/design system` (direction, tokens, components), `ui.md` per feature (flow, wireframes, every state, final copy), anti-slop rules, a UI critique with screenshots, 12-point design score as a ship gate |
| Guardrails | written rules | hooks that **enforce** them: no `.env`/key reads, no force-push, ask before push/merge/deploy/new deps, no edits outside an item's fence, no subagents, secret scan on every write |

## Works with whatever you installed

Specfort ships **no framework presets**. Scaffold with anything — `create-next-app`,
`laravel new`, `rails new`, `cargo new`, `flutter create`, a bare `Makefile` — and
`node scripts/factory.mjs detect` reads the project as it is:

- **Roots** — every folder with a manifest (`package.json`, `pyproject.toml`,
  `composer.json`, `Gemfile`, `go.mod`, `Cargo.toml`, `pubspec.yaml`,
  `pom.xml`/Gradle, `*.csproj`, `mix.exs`, `Package.swift`, `deno.json`), monorepos included.
- **Package manager** — from the lockfile that is actually there.
- **Dependencies** — the names you installed, listed per root, so the agent
  knows your real framework and libraries.
- **Commands** — from your own scripts first (package.json / composer / deno
  scripts, `Makefile`, `justfile`, `Taskfile.yml`). A tool gets a default command
  only when it is installed (`ruff` in your deps → `ruff check .`) or ships with
  the language (`go test`, `cargo test`, `dotnet test`). Nothing is invented.
- **Hot files, UI files, token files** — lockfiles, manifests, root configs,
  migration folders, and the UI file types and theme/token files present in the tree.

Anything else — Zig, C++, Haskell, a custom build — works through a `Makefile` or
`justfile` with `test`/`verify` targets, or an override in `factory/config.json`:

```json
"commands": { ".": { "verify": "make ci" }, "apps/api": { "test": "pnpm test:unit" } }
```

Core rules (security, coding, design) are stack-neutral. `/onboard` writes the
framework-specific part into the "This project" sections of
`coding-standards.md` and `security-standards.md`, based on what you installed.
Guard hooks know the dependency, publish, deploy and destructive-migration
commands of all common ecosystems.

## Install into a project (one command)

```bash
cd my-app                     # any stack, git initialised
npx specfort init             # install
npx specfort doctor           # check it
npx specfort update           # later: get new versions
```

Specfort is on npm as [`specfort`](https://www.npmjs.com/package/specfort). `npx` always fetches the latest
release; to pin one, add the version: `npx specfort@1.0.1 init`.

Add `--dry-run` to see what would change. The installer never overwrites your
own files:
- **Existing `CLAUDE.md`** → it only adds the `@AGENTS.md` import.
- **Existing `AGENTS.md`** → yours is kept; the factory rules go to
  `factory/AGENTS.factory.md`, which your file points to.
- **Existing `.claude/settings.json`** → permissions and hooks are merged, nothing removed.
- **`.gitignore`** → only missing lines are appended.
- **`update`** refreshes skills, checks, hooks, CLI and templates, but
  never touches your plans, specs, standards, design system or config values
  (new config keys are added). A factory file you edited is skipped unless you pass `--force`.

Website and docs live in `site/` (plain HTML, no build). `vercel.json` serves that folder on Vercel; every push to `main` redeploys it once the repo is connected.

Works the same on a fresh scaffold (`create-next-app`, `laravel new`,
`rails new`, `flutter create`, `django-admin startproject`, `dotnet new`…) or an
existing codebase. Then in Claude Code: `/onboard` → `/plan` → `/design system` → `/spec next 3` → approve → `/forge` → `/land`.

## Commands

| Command | What it does |
|---|---|
| `/onboard` | Detect commands, set the Verify command, security tooling, hygiene |
| `/design system` · `/design <ids>` · `/design review <id>` | Design system once; UX spec per feature; UI critique of the built screens |
| `/plan` · `/plan overview` | Interview → project plan + dependency-aware build plan → overview |
| `/spec 3 4 7` · `/spec next 3` | Write several specs in one session, critique + threat model, ask for approval |
| `/forge` · `/forge <id>` · `/forge --all` · `/forge --resume` | Build the next unblocked approved item in its own worktree through every gate, then stop (`--all`: the whole batch) |
| `/build` `/verify` `/secure` `/review` `<id>` | Run one stage for one item |
| `/land` | Merge queue: gate → rebase → re-verify → ask → squash-merge → archive |
| `/fix` | Bug / small change / vuln patch as a fenced item with the same gates |
| `/secure project` | Whole-codebase security baseline |
| `/status` · `/explore` · `/debug` | Read-only helpers |

CLI (no dependencies, Node ≥ 18): `node scripts/factory.mjs detect | ci | board | ready | new | worktree | worktree-remove | set | gate | scan | ui-lint | fingerprint | archive | sync`.
Self-tests: `node --test scripts/test/factory.test.mjs`.

## How several features stay safe

- **Dependencies** — `· needs: 1, 3` in the build plan; nothing starts before its needs ship.
- **Fences** — each spec lists the files it may touch. `ready` never runs two items
  whose fences overlap; a hook blocks edits outside the item's fence.
- **Hot files** (lockfiles, schema, migrations, root config) are held by one item at a time.
- **Fingerprinted receipts** — every gate records a hash of the branch's code;
  any later change makes the receipt stale, and `gate` refuses to ship.
- **Merge queue** — `/land` lands one item, rebases the rest, re-proves them.

## One session, no subagents

Everything runs in the session you're typing in: building, every check, every
repair. A hook blocks subagents, so nothing works in the background where you
can't follow it.

- **One feature per session.** `/forge` takes the next feature to `ready` and
  stops. `/land` it, `/clear`, then `/forge` again: a fresh context per feature is
  cheaper and more accurate. `/forge --all` does the whole batch in one go.
- **Parallel when you want it.** Open a second terminal and run `/forge <id>`
  with another feature. Each session works in its own worktree.
- **Worktrees** go next to the project (`../<repo>.worktrees/<item>`), or
  wherever `git.worktreeRoot` says (`~/.specfort-worktrees/{repo}` works).
  A new worktree gets its dependencies installed first (`git.worktreeSetup`).
  `/land` removes it, and the folder goes with the last one.

## Security model

1. **Spec**: S1 risk triage → authorization matrix, entry points with input
   schemas, concrete security requirements, abuse cases (each must get a test).
2. **Threat model** (medium/high): STRIDE on the feature's data flow.
3. **Build**: validate → authorize → act; owner-scoped queries; security tests last step.
4. **Verify**: every AC/SR/AB needs evidence; missing evidence = fail.
5. **Secure**: adversarial audit checklist + secret scan + `npm audit` (+ semgrep if configured).
6. **Review**: code review for high risk.
7. **Ship**: P0/P1 block; only you can accept one, in chat, on the record.

Guard hooks live in `.claude/hooks/` and are wired in `.claude/settings.json`.
They are a safety net, not a sandbox — keep normal permission prompts on.

## Layout

```
AGENTS.md  CLAUDE.md  NOTICE.md
factory/
  config.json  stack.json (generated)  project-plan.md  build-plan.md  board.md (generated)
  context/  project-overview.md  coding-standards.md  security-standards.md  design-system.md  decisions.md
  work/_template/  spec.md  ui.md  threat-model.md  findings.md  review.md
  work/<id>-<slug>/        # one per item in flight (lives in its worktree while building)
  history/                 # shipped items
.claude/
  settings.json            # permissions + hooks
  hooks/                   # guard-bash, guard-files, guard-agents (blocks every subagent), scan-write
  checks/                  # spec-critic, threat-modeler, verifier, ui-critic, security-auditor, reviewer (main session)
  skills/                  # onboard plan design spec forge build verify secure review land fix status explore debug
scripts/factory.mjs        # detect, ci, board, scheduler, worktrees, gate, secret scan, ui-lint
scripts/test/              # node --test suite (detect fixtures, hooks, scanner, gate)
.github/workflows/factory.yml
```
