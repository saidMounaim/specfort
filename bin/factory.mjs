#!/usr/bin/env node
// Specfort installer — zero dependencies.
//   npx specfort init      install into the current project
//   npx specfort update    update factory files, keep your plans/specs/standards
//   npx specfort doctor    check the install
// Options: --dry-run (show what would change), --force (overwrite files you changed in managed paths)
import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CWD = process.cwd();
const VERSION = JSON.parse(fs.readFileSync(path.join(PKG, "package.json"), "utf8")).version;
const args = process.argv.slice(2);
const cmd = args.find(a => !a.startsWith("-")) ?? "help";
const DRY = args.includes("--dry-run");
const FORCE = args.includes("--force");

// Managed: the factory owns these and `update` refreshes them.
const MANAGED = [
  ".claude/skills", ".claude/checks", ".claude/hooks",
  "scripts/factory.mjs",
  "factory/work/_template", "factory/NOTICE.md",
];
// The self-tests stay in the Specfort repo; `doctor` checks the guards in a project.
const SELF_TESTS = "scripts/test/factory.test.mjs";
// Retired: managed by older versions, removed on `update` when you never edited them.
const RETIRED = [
  "factory/stacks",
  // No subagents any more: checks are checklists in .claude/checks/, building is /build in the main session.
  ".claude/agents",
  // Renamed: Claude Code has built-in /ship and /run, which hide project skills of the same name.
  ".claude/skills/ship", ".claude/skills/run",
  // Renamed to /implement and /complete.
  ".claude/skills/forge", ".claude/skills/land",
  // Merged into the verify, secure and review skills.
  ".claude/checks/verifier.md", ".claude/checks/security-auditor.md", ".claude/checks/reviewer.md",
  SELF_TESTS,
];
// Seeded once: yours after install — `update` never overwrites them.
const SEEDED = [
  "AGENTS.md", "factory/config.json", "factory/project-plan.md", "factory/build-plan.md",
  "factory/context/coding-standards.md", "factory/context/security-standards.md",
  "factory/context/design-system.md", "factory/context/decisions.md", "factory/context/project-overview.md",
  ".github/workflows/factory.yml",
];

const log = [];
const note = (kind, rel, extra = "") => log.push(`${kind.padEnd(9)} ${rel}${extra ? `  ${extra}` : ""}`);
const color = (c, s) => process.stdout.isTTY ? `\x1b[${c}m${s}\x1b[0m` : s;

function walk(rel) {
  const abs = path.join(PKG, rel);
  if (!fs.existsSync(abs)) return [];
  if (fs.statSync(abs).isFile()) return [rel];
  return fs.readdirSync(abs).flatMap(n => walk(path.join(rel, n)));
}
function same(a, b) { return fs.existsSync(b) && fs.readFileSync(a).equals(fs.readFileSync(b)); }
function put(rel, content, kind = "add") {
  note(kind, rel);
  if (DRY) return;
  const dest = path.join(CWD, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, content);
}
function copy(rel, { overwrite }) {
  const src = path.join(PKG, rel), dest = path.join(CWD, rel);
  if (!fs.existsSync(dest)) return put(rel, fs.readFileSync(src));
  if (same(src, dest)) return;
  if (!overwrite) return note("keep", rel, "(yours)");
  const manifest = readManifest();
  const changedByUser = manifest.files?.[rel] && manifest.files[rel] !== hash(fs.readFileSync(dest));
  if (changedByUser && !FORCE) return note("skip", rel, color(33, "(you edited it — rerun with --force to replace)"));
  put(rel, fs.readFileSync(src), "update");
}

const hash = buf => createHash("sha256").update(buf).digest("hex").slice(0, 16);
const MANIFEST = ".factory-manifest.json";
function readManifest() {
  try { return JSON.parse(fs.readFileSync(path.join(CWD, "factory", MANIFEST), "utf8")); } catch { return {}; }
}
function writeManifest() {
  if (DRY) return;
  const files = {};
  for (const rel of MANAGED.flatMap(walk)) {
    const p = path.join(CWD, rel);
    if (fs.existsSync(p)) files[rel] = hash(fs.readFileSync(p));
  }
  // Kept because a workflow still runs it: remember it is ours, so a later `update` can remove it.
  const tests = path.join(CWD, SELF_TESTS), was = readManifest().files?.[SELF_TESTS];
  if (was && fs.existsSync(tests) && hash(fs.readFileSync(tests)) === was) files[SELF_TESTS] = was;
  fs.mkdirSync(path.join(CWD, "factory"), { recursive: true });
  fs.writeFileSync(path.join(CWD, "factory", MANIFEST), JSON.stringify({ version: VERSION, installedAt: new Date().toISOString(), files }, null, 2) + "\n");
}

// CLAUDE.md: create, or add the @AGENTS.md import to an existing one.
function mergeClaudeMd() {
  const dest = path.join(CWD, "CLAUDE.md");
  if (!fs.existsSync(dest)) return copy("CLAUDE.md", { overwrite: false });
  const text = fs.readFileSync(dest, "utf8");
  if (/^@AGENTS\.md\s*$/m.test(text)) return;
  put("CLAUDE.md", `${text.trimEnd()}\n\n# Specfort\n@AGENTS.md\n`, "merge");
}
// AGENTS.md: create, or keep yours and add the factory instructions as a separate file it imports.
function mergeAgentsMd() {
  const dest = path.join(CWD, "AGENTS.md");
  const src = fs.readFileSync(path.join(PKG, "AGENTS.md"), "utf8");
  if (!fs.existsSync(dest)) return put("AGENTS.md", src);
  const text = fs.readFileSync(dest, "utf8");
  if (text.includes("Specfort") || text.includes("factory/AGENTS.factory.md")) return;
  put("factory/AGENTS.factory.md", src);
  put("AGENTS.md", `${text.trimEnd()}\n\n## Specfort\n\nThis project uses the Specfort workflow. Read and follow\n\`factory/AGENTS.factory.md\` (laws, workflow, worktree rules, UI rule, commands).\n`, "merge");
}
// Sections of AGENTS.md exactly as older versions shipped them (sha256, first 16 hex chars).
// `update` swaps an untouched section for the current one and drops retired ones; a section you
// edited is kept. "" is the text before the first heading.
const AGENTS_SHIPPED = {
  "": ["eb9c508bfe7e745d", "aa6bb921bbbc7910"],
  "What this is": ["02341c3c8abd3464"],
  "The three laws": ["f3139504a018f5d6"],
  "Proportional engineering": ["8a466c1f1e9261da"],
  "Where things live": ["346775c943c6fb78", "1b928b1411bf5d50"],
  "Workflow": ["f4f7a6d927161e58", "3d9deb08b14f3d4a", "b8d960e77f7879ec", "457c9b0579be55e3", "7a2759e6d8744ce7"],
  "UI rule": ["443a0fca9139ca81", "c366150b8facfc07"],
  "Parallel-work rules": ["5c01015d7f7cd9ce"],
  "Worktree rules": ["759e83ea00b053af"],
  "Stack and commands": ["e451bd61a4465edc"],
};
const AGENTS_RENAMED = { "Parallel-work rules": "Worktree rules" };
function splitSections(text) {
  const [head, ...rest] = text.replace(/\r\n/g, "\n").split(/^(?=## )/m);
  return [["", head.trimEnd()], ...rest.map(p => [p.match(/^## (.+)/)[1].trim(), p.trimEnd()])];
}
// Bring the factory's AGENTS.md (or factory/AGENTS.factory.md) up to date, section by section.
function migrateAgentsMd() {
  const rel = ["factory/AGENTS.factory.md", "AGENTS.md"].find(r => fs.existsSync(path.join(CWD, r)) &&
    (r !== "AGENTS.md" || fs.readFileSync(path.join(CWD, r), "utf8").includes("Specfort")));
  if (!rel) return;
  const text = fs.readFileSync(path.join(CWD, rel), "utf8");
  const ours = new Map(splitSections(fs.readFileSync(path.join(PKG, "AGENTS.md"), "utf8")));
  const out = [], kept = [];
  for (const [name, body] of splitSections(text)) {
    const target = AGENTS_RENAMED[name] ?? name;
    if (!AGENTS_SHIPPED[name]?.includes(hash(body))) { out.push(body); if (body !== ours.get(name)) kept.push([name, body]); continue; }
    if (ours.has(target) && !out.includes(ours.get(target))) out.push(ours.get(target)); // untouched → current text
    // untouched and retired → dropped
  }
  // New sections go before "Stack and commands" (or at the end).
  const names = splitSections(out.join("\n\n")).map(([n]) => n);
  for (const [name, body] of ours) {
    if (names.includes(name)) continue;
    const at = out.findIndex(b => /^## Stack and commands/.test(b));
    out.splice(at < 0 ? out.length : at, 0, body);
  }
  // /onboard edits the section with this command in every project, so replace the command by itself.
  const next = out.filter(Boolean).join("\n\n").replace(`\`node --test ${SELF_TESTS}\` (Specfort itself)`, "`npx specfort doctor` (Specfort itself)") + "\n";
  if (next !== text.replace(/\r\n/g, "\n")) put(rel, next, "merge");
  if (kept.some(([, b]) => /`builder`|builder agent|subagent/.test(b)))
    note("check", rel, color(33, "(a section you edited still mentions the builder agent or subagents — Specfort now runs everything in the main session; update it)"));
}
// .claude/settings.json and .codex/hooks.json: union permissions, append hooks that aren't there yet.
function mergeSettings(rel) {
  const ours = JSON.parse(fs.readFileSync(path.join(PKG, rel), "utf8"));
  const dest = path.join(CWD, rel);
  if (!fs.existsSync(dest)) return put(rel, JSON.stringify(ours, null, 2) + "\n");
  let theirs;
  try { theirs = JSON.parse(fs.readFileSync(dest, "utf8")); }
  catch { return note("skip", rel, color(31, "(invalid JSON — fix it, then rerun)")); }
  const out = structuredClone(theirs);
  if (ours.permissions) out.permissions ??= {};
  for (const k of ours.permissions ? ["deny", "ask", "allow"] : []) {
    const set = new Set([...(theirs.permissions?.[k] ?? []), ...(ours.permissions[k] ?? [])]);
    out.permissions[k] = [...set];
  }
  out.hooks ??= {};
  for (const [event, groups] of Object.entries(ours.hooks)) {
    out.hooks[event] ??= [];
    for (const g of groups) {
      const cmds = g.hooks.map(h => h.command);
      const present = out.hooks[event].some(eg => (eg.hooks ?? []).some(h => cmds.includes(h.command)));
      if (!present) out.hooks[event].push(g);
    }
  }
  const next = JSON.stringify(out, null, 2) + "\n";
  if (next !== fs.readFileSync(dest, "utf8")) put(rel, next, "merge");
}
// .gitignore: append missing lines.
function mergeGitignore() {
  const ours = fs.readFileSync(path.join(PKG, "gitignore.template"), "utf8").split("\n");
  const dest = path.join(CWD, ".gitignore");
  const have = fs.existsSync(dest) ? fs.readFileSync(dest, "utf8") : "";
  const haveSet = new Set(have.split("\n").map(l => l.trim()));
  const missing = ours.filter(l => l.trim() && !l.startsWith("#") && !haveSet.has(l.trim()));
  if (!missing.length) return;
  put(".gitignore", `${have.trimEnd()}${have ? "\n\n" : ""}# Specfort\n${missing.join("\n")}\n`, have ? "merge" : "add");
}
// factory/config.json: add new keys from newer versions, drop keys no version reads, never change your values.
function mergeConfig() {
  const rel = "factory/config.json";
  const dest = path.join(CWD, rel);
  const ours = JSON.parse(fs.readFileSync(path.join(PKG, rel), "utf8"));
  if (!fs.existsSync(dest)) return put(rel, JSON.stringify(ours, null, 2) + "\n");
  const theirs = JSON.parse(fs.readFileSync(dest, "utf8"));
  const fillMissing = (t, o) => { for (const [k, v] of Object.entries(o)) { if (!(k in t)) t[k] = v; else if (v && typeof v === "object" && !Array.isArray(v) && typeof t[k] === "object") fillMissing(t[k], v); } return t; };
  const merged = fillMissing(structuredClone(theirs), ours);
  delete merged.gates; // retired: every check now runs in the main session
  delete merged.schemaVersion;
  if (merged.git) delete merged.git.fixBranchPrefix;
  for (const k of ["agents", "stopOnOpenQuestion"]) if (merged.run) delete merged.run[k];
  for (const k of ["asvsLevel", "secretScan"]) if (merged.security) delete merged.security[k];
  const next = JSON.stringify(merged, null, 2) + "\n";
  if (next !== fs.readFileSync(dest, "utf8")) put(rel, next, "merge");
}

// Delete files from retired paths that are still exactly as an older version installed them.
function retire(manifest) {
  const dir = path.join(CWD, ".github", "workflows");
  const runsTests = (fs.existsSync(dir) ? fs.readdirSync(dir) : [])
    .filter(f => /\.ya?ml$/.test(f) && fs.readFileSync(path.join(dir, f), "utf8").includes(SELF_TESTS)).map(f => `.github/workflows/${f}`);
  for (const [rel, h] of Object.entries(manifest.files ?? {})) {
    if (!RETIRED.some(r => rel === r || rel.startsWith(r + "/"))) continue;
    const abs = path.join(CWD, rel);
    if (!fs.existsSync(abs)) continue;
    if (rel === SELF_TESTS && runsTests.length) { note("keep", rel, color(33, `(no longer needed, but ${runsTests.join(", ")} runs it: delete the step "Factory tests" there, then run update again)`)); continue; }
    if (hash(fs.readFileSync(abs)) !== h && !FORCE) { note("keep", rel, color(33, "(retired, but you edited it — delete it yourself)")); continue; }
    note("remove", rel);
    if (DRY) continue;
    fs.rmSync(abs);
    for (let d = path.dirname(abs); d !== CWD && fs.existsSync(d) && !fs.readdirSync(d).length; d = path.dirname(d)) fs.rmdirSync(d);
  }
}

function isGitRepo() {
  try { execFileSync("git", ["rev-parse", "--is-inside-work-tree"], { cwd: CWD, stdio: "ignore" }); return true; } catch { return false; }
}

function install(mode) {
  if (path.resolve(CWD) === path.resolve(PKG)) { console.error("Run this inside your project, not inside the factory package."); process.exit(1); }
  const prev = readManifest();
  if (mode === "init" && prev.version) console.log(color(33, `Factory ${prev.version} is already installed here — use "update". Continuing safely (nothing of yours is overwritten).`));
  if (mode === "update" && !prev.version) { console.error('No factory found here. Run "init" first.'); process.exit(1); }
  if (!isGitRepo()) console.log(color(33, "Note: this folder is not a Git repo yet. Worktrees need one: git init && git add -A && git commit -m init"));

  for (const rel of MANAGED.flatMap(walk)) copy(rel, { overwrite: mode === "update" });
  if (mode === "update") retire(prev);
  for (const rel of SEEDED) if (rel !== "AGENTS.md" && rel !== "factory/config.json") copy(rel, { overwrite: false });
  mergeAgentsMd(); if (mode === "update") migrateAgentsMd();
  mergeClaudeMd(); mergeSettings(".claude/settings.json"); mergeSettings(".codex/hooks.json"); mergeGitignore(); mergeConfig();
  for (const d of ["factory/work", "factory/history"]) if (!DRY) fs.mkdirSync(path.join(CWD, d), { recursive: true });

  console.log(`\n${color(1, `Specfort ${VERSION}`)} — ${mode}${DRY ? " (dry run)" : ""}\n`);
  console.log(log.length ? log.join("\n") : "Everything is up to date.");
  if (DRY) return;
  // Before writeManifest: sync recognizes older copies by the previous manifest.
  const sync = spawnSync("node", ["scripts/factory.mjs", "sync"], { cwd: CWD, encoding: "utf8" });
  if (sync.status !== 0) console.log(color(33, `Codex skills were not updated: ${(sync.stderr ?? "").trim() || "run node scripts/factory.mjs sync"}`));
  for (const line of (sync.stdout ?? "").split("\n")) if (line.startsWith("kept ")) console.log(color(33, line));
  writeManifest();
  console.log(`\n${color(32, "Done.")} Next, open Claude Code here and run:\n  /onboard   read your project: roots, installed tools, commands, security tooling\n  /plan      plan the product and features\n\nIn Codex: trust the project, then run /hooks once and trust the guards. Until then they do nothing there.\nSkills start with $ in Codex: $onboard, $plan.\n`);
}

function doctor() {
  const checks = [];
  const ok = (name, pass, detail = "") => checks.push([pass, name, detail]);
  const [major] = process.versions.node.split(".").map(Number);
  ok("Node ≥ 18", major >= 18, process.versions.node);
  ok("Git repo", isGitRepo());
  const m = readManifest();
  ok("Factory installed", !!m.version, m.version ? `v${m.version} (package v${VERSION})` : "run init");
  for (const f of ["AGENTS.md", "CLAUDE.md", ".claude/settings.json", "scripts/factory.mjs", "factory/config.json"])
    ok(f, fs.existsSync(path.join(CWD, f)));
  for (const [name, rel, detail] of [["Guard hooks wired", ".claude/settings.json", ""], ["Codex guard hooks wired", ".codex/hooks.json", "Codex runs them only after you trust them once with /hooks"]]) {
    try {
      const hooks = JSON.stringify(JSON.parse(fs.readFileSync(path.join(CWD, rel), "utf8")).hooks ?? {});
      const wired = ["guard-bash.mjs", "guard-files.mjs", "guard-agents.mjs"].every(h => hooks.includes(h));
      ok(name, wired, wired ? detail : "run update");
    } catch { ok(name, false, `${rel} missing or invalid`); }
  }
  const agents = path.join(CWD, ".claude", "agents");
  const leftover = fs.existsSync(agents) ? fs.readdirSync(agents).filter(f => f.endsWith(".md")) : [];
  ok("No subagents", !leftover.length, leftover.length ? `.claude/agents/${leftover.join(", ")} — Specfort runs everything in the main session; run update or delete them` : "");
  ok("Project detected", fs.existsSync(path.join(CWD, "factory/stack.json")), "run /onboard");
  // Give each guard sample events, as text only: exit 2 means it blocks, 0 that it lets them through.
  // The harmless ones catch a guard that blocks everything, for example because it crashes.
  const samples = {
    "guard-bash": [["Bash", { command: "git push --force origin main" }, 2], ["Bash", { command: "git status" }, 0]],
    "guard-files": [["Read", { file_path: path.join(CWD, ".env") }, 2], ["Read", { file_path: path.join(CWD, "AGENTS.md") }, 0]],
    "guard-agents": [["Agent", { subagent_type: "general-purpose" }, 2]],
  };
  for (const [name, events] of Object.entries(samples)) {
    const bad = events.find(([tool_name, tool_input, want]) => spawnSync("node", [path.join(CWD, ".claude", "hooks", `${name}.mjs`)],
      { cwd: CWD, input: JSON.stringify({ tool_name, tool_input, cwd: CWD }), timeout: 10_000, env: { ...process.env, CLAUDE_PROJECT_DIR: CWD } }).status !== want);
    ok(`${name} works`, !bad, bad ? `it should ${bad[2] ? "block" : "allow"}: ${bad[0]} ${Object.values(bad[1])[0]} (run update)` : "");
  }
  for (const [pass, name, detail] of checks) console.log(`${pass ? color(32, "✓") : color(31, "✗")} ${name}${detail ? `  ${color(2, detail)}` : ""}`);
  process.exit(checks.every(c => c[0]) ? 0 : 1);
}

switch (cmd) {
  case "init": install("init"); break;
  case "update": install("update"); break;
  case "doctor": doctor(); break;
  case "version": console.log(VERSION); break;
  default: {
    const lines = fs.readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").slice(1);
    console.log(lines.slice(0, lines.findIndex(l => !l.startsWith("//"))).map(l => l.replace(/^\/\/ ?/, "")).join("\n"));
  }
}
