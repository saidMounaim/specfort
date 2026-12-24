# Specfort

**Every feature passes the gate.** A spec-first, security-first workflow for
Claude Code and Codex. You plan and approve; the agent builds each feature in its
own Git worktree and proves it works before you merge.

```
/plan ─▶ /spec 3 4 7 ─▶ you approve ─▶ /implement ─▶ /complete
                                       build ▸ verify ▸ UI ▸ secure      asks you before each merge
```

Full documentation: [specfort-ai.vercel.app/docs](https://specfort-ai.vercel.app/docs)

## Install

```bash
cd my-app                          # any stack, git initialised
npx specfort@latest init           # install
npx specfort@latest doctor         # check it
npx specfort@latest update         # later: get new versions
```

It never overwrites your own files: an existing `CLAUDE.md`, `AGENTS.md`,
`.claude/settings.json`, `.codex/hooks.json` or `.gitignore` is kept and added to.
`update` refreshes skills, checks, hooks and the CLI, skips the ones you edited,
and leaves your plans, specs and standards alone. `--dry-run` shows the changes first.

Then, in Claude Code: `/onboard` → `/plan` → `/spec next 3` → approve →
`/implement` → `/complete`. In Codex the same skills start with `$`: `$plan`.

**Codex, once:** trust the project, then run `/hooks` and trust the guards. Until
you do, they don't run there.

## Commands

| Command | What it does |
|---|---|
| `/onboard` | Reads your project: roots, real commands, security tooling |
| `/plan` | A short interview, then the project plan and a build plan with dependencies |
| `/design system` · `/design <ids>` | The design system once; a UX spec per feature |
| `/spec 3 4 7` · `/spec next 3` | Writes the specs, critiques them, asks for your approval |
| `/implement` · `<id>` · `--all` · `--resume` | Builds the next approved feature and proves it, then stops |
| `/review <id>` | Second opinion from a fresh session; required for high risk |
| `/complete` | Checks the gate, rebases, proves again, asks you, merges |
| `/fix` | A bug or small change, with a short spec and the same gates |
| `/build` `/verify` `/secure` `<id>` | One stage by itself (`/secure project`: the whole codebase) |
| `/status` · `/explore` · `/debug` | Read-only helpers |

## What makes it safe

- **Specs you can test.** Acceptance criteria, who may do what, and abuse cases.
  Low-risk work gets a short spec; risky work also gets a threat model.
- **Verified by using it.** `/verify` runs your checks, starts the app, tries every
  criterion and bad input, and says what it did not test.
- **A gate that checks facts.** It refuses files outside the approved list,
  uncommitted code, a spec changed after your yes, open P0/P1 findings, and
  checks that are older than the code.
- **Fresh eyes on risky work.** The session that built a high-risk feature can't
  sign its review: use a new session, or let Codex review Claude's work.
- **Guards in both tools.** No reading `.env` or keys, no force-push, no edits
  outside the approved files. Push, deploys, new dependencies and changes to the
  guards need your yes (Codex can't ask from a hook, so there you run them yourself).

Guards are a safety net, not a sandbox: a script can still get around them. Keep
permission prompts on, and protect your main branch on GitHub.

## Several features at once

Each spec lists the files it may touch and what it `needs:`. Features that overlap
wait for each other; the rest can run side by side. Open a second terminal and run
`/implement <id>`. There are no subagents, so you can follow everything.

## Any stack

No framework presets: `/onboard` reads your manifests, lockfiles, installed tools and
scripts. Anything unusual works through a `Makefile`, or an override in
`factory/config.json`:

```json
"commands": { ".": { "verify": "make ci" } }
```

## This repository

`site/` is the website (plain HTML, deployed from `main`). Self-tests: `npm test`.
Derived from [AI Blueprint](https://github.com/aiblueprinthq/ai-blueprint) (MIT); see
`NOTICE.md`.
