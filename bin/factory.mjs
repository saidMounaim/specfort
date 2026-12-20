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
  ".claude/skills", ".claude/agents", ".claude/checks", ".claude/hooks",
  "scripts/factory.mjs", "scripts/test",
  "factory/work/_template", "factory/NOTICE.md",
];
// Retired: managed by older versions, removed on `update` when you never edited them.
const RETIRED = [
  "factory/stacks",
  // Review agents became same-session checklists in .claude/checks/.
  ".claude/agents/spec-critic.md", ".claude/agents/threat-modeler.md", ".claude/agents/verifier.md",
  ".claude/agents/ui-critic.md", ".claude/agents/security-auditor.md", ".claude/agents/reviewer.md",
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
  put("AGENTS.md", `${text.trimEnd()}\n\n## Specfort\n\nThis project uses the Specfort workflow. Read and follow\n\`factory/AGENTS.factory.md\` (laws, workflow, parallel rules, UI rule, commands).\n`, "merge");
}
// .claude/settings.json: union permissions, append hooks that aren't there yet.
function mergeSettings() {
  const rel = ".claude/settings.json";
  const ours = JSON.parse(fs.readFileSync(path.join(PKG, rel), "utf8"));
  const dest = path.join(CWD, rel);
  if (!fs.existsSync(dest)) return put(rel, JSON.stringify(ours, null, 2) + "\n");
  let theirs;
  try { theirs = JSON.parse(fs.readFileSync(dest, "utf8")); }
  catch { return note("skip", rel, color(31, "(invalid JSON — fix it, then rerun)")); }
  const out = structuredClone(theirs);
  out.permissions ??= {};
  for (const k of ["deny", "ask", "allow"]) {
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
  if (merged.run) delete merged.run.agents;
  const next = JSON.stringify(merged, null, 2) + "\n";
  if (next !== fs.readFileSync(dest, "utf8")) put(rel, next, "merge");
}

// Delete files from retired paths that are still exactly as an older version installed them.
function retire(manifest) {
  for (const [rel, h] of Object.entries(manifest.files ?? {})) {
    if (!RETIRED.some(r => rel === r || rel.startsWith(r + "/"))) continue;
    const abs = path.join(CWD, rel);
    if (!fs.existsSync(abs)) continue;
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
  mergeAgentsMd(); mergeClaudeMd(); mergeSettings(); mergeGitignore(); mergeConfig();
  for (const d of ["factory/work", "factory/history"]) if (!DRY) fs.mkdirSync(path.join(CWD, d), { recursive: true });

  console.log(`\n${color(1, `Specfort ${VERSION}`)} — ${mode}${DRY ? " (dry run)" : ""}\n`);
  console.log(log.length ? log.join("\n") : "Everything is up to date.");
  if (DRY) return;
  writeManifest();
  spawnSync("node", ["scripts/factory.mjs", "sync"], { cwd: CWD, stdio: "ignore" });
  console.log(`\n${color(32, "Done.")} Next, open Claude Code here and run:\n  /onboard   read your project: roots, installed tools, commands, security tooling\n  /plan      plan the product and features\n`);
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
  try {
    const s = JSON.parse(fs.readFileSync(path.join(CWD, ".claude/settings.json"), "utf8"));
    ok("Guard hooks wired", ["guard-bash.mjs", "guard-agents.mjs"].every(h => JSON.stringify(s.hooks ?? {}).includes(h)));
  } catch { ok("Guard hooks wired", false, "settings.json missing or invalid"); }
  ok("Project detected", fs.existsSync(path.join(CWD, "factory/stack.json")), "run /onboard");
  if (fs.existsSync(path.join(CWD, "scripts/test/factory.test.mjs"))) {
    const r = spawnSync("node", ["--test", "--test-reporter=tap", "scripts/test/factory.test.mjs"], { cwd: CWD, encoding: "utf8" });
    const pass = (r.stdout.match(/^# pass (\d+)/m) ?? [])[1], fail = (r.stdout.match(/^# fail (\d+)/m) ?? [])[1];
    ok("Self-tests", r.status === 0, `${pass ?? "?"} passed, ${fail ?? "?"} failed`);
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
