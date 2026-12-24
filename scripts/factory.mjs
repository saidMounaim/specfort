#!/usr/bin/env node
// Factory CLI — zero dependencies, Node >= 18.
// Usage: node scripts/factory.mjs <command> [args]
//   board                     Print and write factory/board.md (all items, all worktrees)
//   new <id>                  Create factory/work/<id>-<slug>/ from the template
//   ready [--json]            Approved items that can start now, as a parallel-safe batch
//   worktree <item>           Create the item's worktree + branch, move its folder in, list setup commands
//   worktree-remove <item>    Remove a clean worktree (never forces)
//   set <item> <status>       Change an item's status; "approved" also records what was approved
//   fingerprint [--base b]    Hash of everything this branch changes vs the default branch
//   scan [paths…] [--staged]  Secret scan (tracked + untracked files by default)
//   gate <item>               Mechanical check before merging (approval, fence, commits, steps, findings, receipts)
//   archive <item>            Move a shipped item to factory/history and tick the build plan
//   sync                      Mirror .claude/skills → .agents/skills for Codex & co.
//   detect [--apply] [--json] Read the project (roots, lockfiles, installed deps, scripts) → factory/stack.json
//   ci [--write]              Print (or write) a GitHub Actions workflow with one job per detected root
//   ui-lint [files…]          Flag raw colors/sizes and AI-slop patterns in changed UI files
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const STATUSES = ["draft", "approved", "building", "verifying", "securing", "reviewing", "ready", "shipped", "blocked"];
const ACTIVE = ["building", "verifying", "securing", "reviewing", "ready"];

// ---------- helpers ----------
let gitCwd; // set to ROOT once it is known, so paths git prints are relative to the project
function git(args, opts = {}) {
  return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], cwd: gitCwd, ...opts }).trim();
}
function tryGit(args, opts) {
  try { return git(args, opts); } catch { return null; }
}
function die(msg, code = 1) { console.error(`factory: ${msg}`); process.exit(code); }

// Project root: the nearest folder (from cwd up) holding factory/config.json, else the Git top level.
// Looking for factory/ first keeps a parent repo (e.g. an accidental `git init` in $HOME) from hijacking it.
function findRoot(start = process.cwd()) {
  for (let dir = path.resolve(start); ; dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, "factory", "config.json"))) return dir;
    if (path.dirname(dir) === dir) return null;
  }
}
const ROOT = findRoot() ?? tryGit(["rev-parse", "--show-toplevel"]) ?? process.cwd();
gitCwd = ROOT;
const F = (...p) => path.join(ROOT, "factory", ...p);

function readConfig() {
  const p = F("config.json");
  if (!fs.existsSync(p)) return {};
  try { return JSON.parse(fs.readFileSync(p, "utf8")); }
  catch (e) { die(`factory/config.json is invalid JSON: ${e.message}`); }
}
const CFG = readConfig();
const DEFAULT_BRANCH = CFG.git?.defaultBranch ?? "main";

function slugify(s) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

// Minimal front-matter parser for the spec shape we control.
function parseFrontMatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return { data: {}, body: text, raw: "" };
  const data = {};
  let listKey = null;
  for (const rawLine of m[1].split(/\r?\n/)) {
    const line = rawLine.replace(/\s+#.*$/, "");
    if (!line.trim()) continue;
    const item = line.match(/^\s+-\s+(.*)$/);
    if (item && listKey) { data[listKey].push(unquote(item[1].trim())); continue; }
    const kv = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (!kv) continue;
    const [, k, v] = kv;
    if (v === "") { data[k] = []; listKey = k; continue; }
    listKey = null;
    if (/^\[.*\]$/.test(v)) data[k] = v.slice(1, -1).split(",").map(s => unquote(s.trim())).filter(Boolean);
    else data[k] = unquote(v.trim());
  }
  return { data, body: text.slice(m[0].length), raw: m[0] };
}
function unquote(s) { return s.replace(/^["']|["']$/g, ""); }

function setFrontMatterField(text, key, value) {
  const re = new RegExp(`^(${key}:\\s*)([^\\n#]*?)(\\s+#.*)?$`, "m");
  if (!re.test(text.split(/\n---/)[0] + "\n")) die(`front matter has no "${key}" field`);
  return text.replace(re, (_, a, _b, c) => `${a}${value}${c ?? ""}`);
}

// What the user approves: the front matter that decides scope and risk, and the spec's text.
// Not part of it: status, ticked steps, build notes, open questions and the footer.
function contractHash(text) {
  const { body, raw } = parseFrontMatter(text.replace(/\r\n/g, "\n"));
  const front = raw.split("\n").filter(l => !/^(status|approved|attempt):/.test(l)).join("\n");
  const sections = body.replace(/\n---[ \t]*\n(?![\s\S]*\n## )[\s\S]*$/, "\n").split(/^(?=## )/m)
    .filter(p => !/^##\s*\d*\.?\s*(Notes for the build|Open questions)/i.test(p));
  const plain = sections.join("").replace(/^(\s*-\s+)\[[xX]\]/gm, "$1[ ]").replace(/\s+/g, " ").trim();
  return createHash("sha256").update(front + plain).digest("hex").slice(0, 16);
}
// "" when the spec is still the one the user approved, else the reason.
function approvalProblem(it) {
  if (!it.fm.approved) return "no approval recorded: ask the user, then run set <id> approved";
  return it.fm.approved === contractHash(it.text) ? "" : "changed after it was approved: show the user what changed, then run set <id> approved";
}

// ---------- build plan ----------
function readBuildPlan() {
  const p = F("build-plan.md");
  if (!fs.existsSync(p)) return [];
  const items = [];
  const re = /^\s*-\s+\[( |x|X)\]\s+([0-9]+[a-z]?)\.\s+\*\*(.+?)\*\*\s*(?:-|—)?\s*(.*)$/;
  for (const line of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
    const m = line.match(re);
    if (!m) continue;
    const [, box, id, title, rest] = m;
    const needsM = rest.match(/·\s*needs:\s*(.+)$/);
    const needs = needsM && !/^none$/i.test(needsM[1].trim())
      ? needsM[1].split(/[ ,]+/).map(s => s.trim()).filter(Boolean) : [];
    items.push({ id, title: title.trim(), done: box.toLowerCase() === "x", needs,
      description: rest.replace(/·\s*needs:.*$/, "").trim() });
  }
  return items;
}

// ---------- work items (main checkout + every worktree) ----------
function worktrees() {
  const out = tryGit(["worktree", "list", "--porcelain"]);
  if (!out) return [{ path: ROOT, branch: null }];
  const list = [];
  let cur = null;
  for (const line of out.split("\n")) {
    if (line.startsWith("worktree ")) { cur = { path: line.slice(9), branch: null }; list.push(cur); }
    else if (line.startsWith("branch ") && cur) cur.branch = line.slice(7).replace("refs/heads/", "");
  }
  return list;
}

function itemsIn(dir, location) {
  const workDir = path.join(dir, "factory", "work");
  if (!fs.existsSync(workDir)) return [];
  return fs.readdirSync(workDir, { withFileTypes: true })
    .filter(d => d.isDirectory() && !d.name.startsWith("_"))
    .map(d => {
      const folder = path.join(workDir, d.name);
      const specPath = path.join(folder, "spec.md");
      if (!fs.existsSync(specPath)) return null;
      const text = fs.readFileSync(specPath, "utf8");
      const { data, body } = parseFrontMatter(text);
      return { name: d.name, folder, specPath, text, body, fm: data, location };
    })
    .filter(Boolean);
}

function mainRoot() {
  return path.resolve(worktrees()[0]?.path ?? ROOT);
}
function allItems() {
  const map = new Map();
  const MAIN = mainRoot();
  for (const wt of worktrees()) {
    const isMain = path.resolve(wt.path) === MAIN;
    for (const it of itemsIn(wt.path, isMain ? "main" : wt.path)) {
      // In a feature worktree only the item whose branch it is counts — other item folders
      // there are stale copies inherited from the default branch.
      if (!isMain && it.fm.branch !== wt.branch) continue;
      // The live worktree copy wins over the main checkout copy.
      if (!map.has(it.name) || !isMain) map.set(it.name, it);
    }
  }
  return [...map.values()];
}

function findItem(ref, items = allItems()) {
  if (!ref) die("missing <item> (id, slug or folder name)");
  const hit = items.filter(i => i.name === ref || String(i.fm.id) === ref ||
    i.name.replace(/^[0-9]+[a-z]?-/, "") === ref);
  if (hit.length === 0) die(`no work item matches "${ref}"`);
  if (hit.length > 1) die(`"${ref}" is ambiguous: ${hit.map(h => h.name).join(", ")}`);
  return hit[0];
}

function openQuestions(body) {
  const m = body.match(/##\s*\d*\.?\s*Open questions\s*\n([\s\S]*?)(\n##\s|\n---\s*\n|$)/i);
  if (!m) return [];
  return m[1].split("\n").map(l => l.trim())
    .filter(l => /^(-|\*|\d+\.)\s+\S/.test(l) && !/^(-|\*)\s*(none|empty)/i.test(l));
}
function steps(body) {
  const all = [...body.matchAll(/^\s*-\s+\[( |x|X)\]\s+\*\*(.+?)\*\*/gm)];
  return { total: all.length, done: all.filter(s => s[1].toLowerCase() === "x").length };
}

// ---------- glob overlap ----------
// Can some path match both globs? Segment-wise intersection; "**" spans any number of segments.
export function globsOverlap(a, b) {
  const A = a.replace(/^\.\//, "").split("/"), B = b.replace(/^\.\//, "").split("/");
  const segOk = (x, y) => {
    const wx = /[*?[{]/.test(x), wy = /[*?[{]/.test(y);
    if (!wx && !wy) return x === y;
    if (wx && wy) return true; // conservative: two wildcard segments may intersect
    return wx ? segRegex(x).test(y) : segRegex(y).test(x);
  };
  const seen = new Map();
  const m = (i, j) => {
    const k = `${i},${j}`;
    if (seen.has(k)) return seen.get(k);
    let r;
    if (i === A.length && j === B.length) r = true;
    else if (A[i] === "**") r = m(i + 1, j) || (j < B.length && m(i, j + 1));
    else if (B[j] === "**") r = m(i, j + 1) || (i < A.length && m(i + 1, j));
    else if (i === A.length || j === B.length) r = false;
    else r = segOk(A[i], B[j]) && m(i + 1, j + 1);
    seen.set(k, r);
    return r;
  };
  return m(0, 0);
}
function segRegex(s) {
  return new RegExp(`^${s.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*").replace(/\?/g, "[^/]")}$`);
}
function hotFilesTouched(touches) {
  const hot = CFG.hotFiles ?? [];
  return hot.filter(h => touches.some(t => globsOverlap(t, h)));
}

// ---------- commands ----------
function where(it) {
  if (it.location === "main") return "main";
  return path.relative(mainRoot(), it.location) || it.location;
}
function cmdBoard() {
  const plan = readBuildPlan();
  const items = allItems();
  const byId = new Map(items.map(i => [String(i.fm.id), i]));
  const rows = [];
  for (const p of plan) {
    const it = byId.get(p.id);
    const st = p.done ? "shipped" : it ? it.fm.status : "planned";
    const s = it ? steps(it.body) : null;
    rows.push([p.id, p.title, st, it?.fm.risk ?? "", p.needs.join(",") || "-",
      s ? `${s.done}/${s.total}` : "", it ? where(it) : ""]);
    byId.delete(p.id);
  }
  for (const it of byId.values()) // fixes and items not in the plan
    rows.push([it.fm.id, it.fm.title, it.fm.status, it.fm.risk ?? "", (it.fm.needs ?? []).join(",") || "-",
      `${steps(it.body).done}/${steps(it.body).total}`, where(it)]);
  const head = ["ID", "Title", "Status", "Risk", "Needs", "Steps", "Where"];
  const md = [`# Board`, ``, `> Generated by \`node scripts/factory.mjs board\` at ${new Date().toISOString()}. Do not edit.`, ``,
    `| ${head.join(" | ")} |`, `|${head.map(() => "---").join("|")}|`,
    ...rows.map(r => `| ${r.map(c => String(c).replace(/\|/g, "\\|")).join(" | ")} |`), ``].join("\n");
  fs.writeFileSync(F("board.md"), md);
  const w = head.map((h, i) => Math.max(h.length, ...rows.map(r => String(r[i]).length)));
  const fmt = r => r.map((c, i) => String(c).padEnd(w[i])).join("  ");
  console.log(fmt(head)); console.log(w.map(n => "-".repeat(n)).join("  "));
  rows.forEach(r => console.log(fmt(r)));
}

function cmdNew(id) {
  if (!id) die("usage: new <build-plan id>");
  const p = readBuildPlan().find(x => x.id === id);
  if (!p) die(`build-plan has no item "${id}"`);
  if (p.done) die(`item ${id} is already shipped — use /fix to change it`);
  const slug = slugify(p.title);
  const name = `${id}-${slug}`;
  const dest = F("work", name);
  if (allItems().some(i => String(i.fm.id) === id)) die(`a work item for ${id} already exists`);
  const tpl = F("work", "_template");
  if (!fs.existsSync(tpl)) die("factory/work/_template is missing");
  fs.cpSync(tpl, dest, { recursive: true });
  let spec = fs.readFileSync(path.join(dest, "spec.md"), "utf8");
  const prefix = CFG.git?.featureBranchPrefix ?? "feature/";
  spec = spec
    .replace(/^id: .*$/m, `id: "${id}"`)
    .replace(/^title: .*$/m, `title: "${p.title.replace(/"/g, "'")}"`)
    .replace(/^needs: .*$/m, `needs: [${p.needs.map(n => `"${n}"`).join(", ")}]`)
    .replace(/^branch: .*$/m, `branch: "${prefix}${slug}"`)
    .replace(/^# <Title>$/m, `# ${p.title}`);
  fs.writeFileSync(path.join(dest, "spec.md"), spec);
  console.log(path.relative(ROOT, dest));
}

// With `only`, that item is judged by itself against what is in flight, not after lower ids.
function computeReady(only) {
  const plan = readBuildPlan();
  const shipped = new Set(plan.filter(p => p.done).map(p => p.id));
  const items = allItems();
  items.filter(i => i.fm.status === "shipped").forEach(i => shipped.add(String(i.fm.id)));
  const active = items.filter(i => ACTIVE.includes(i.fm.status));
  const max = CFG.parallel?.maxConcurrent ?? 3;
  const slots = Math.max(0, max - active.length);
  const held = active.map(i => ({ name: i.name, touches: i.fm.touches ?? [] }));
  const batch = [], skipped = [];
  const candidates = items.filter(i => i.fm.status === "approved" && (!only || i.name === only))
    .sort((a, b) => String(a.fm.id).localeCompare(String(b.fm.id), undefined, { numeric: true }));
  for (const it of candidates) {
    const why = [];
    const unmet = (it.fm.needs ?? []).filter(n => !shipped.has(String(n)));
    if (unmet.length) why.push(`waiting for ${unmet.join(", ")}`);
    if (openQuestions(it.body).length) why.push("has open questions");
    const unapproved = approvalProblem(it);
    if (unapproved) why.push(unapproved);
    const touches = it.fm.touches ?? [];
    if (!touches.length || touches.some(t => t.includes("<") || t === "src/example/**")) why.push("touches: not filled in");
    for (const h of held) {
      const clash = touches.find(t => h.touches.some(u => globsOverlap(t, u)));
      if (clash) { why.push(`overlaps ${h.name} on ${clash}`); break; }
    }
    if (!why.length && batch.length >= slots) why.push(`no free slot (maxConcurrent ${max})`);
    if (why.length) { skipped.push({ name: it.name, why }); continue; }
    batch.push({ name: it.name, id: it.fm.id, branch: it.fm.branch, risk: it.fm.risk, hot: hotFilesTouched(touches) });
    held.push({ name: it.name, touches });
  }
  return { active: active.map(i => i.name), slots, batch, skipped };
}
function cmdReady(json) {
  const r = computeReady();
  if (json) return console.log(JSON.stringify(r, null, 2));
  console.log(`Active: ${r.active.length ? r.active.join(", ") : "none"} · free slots: ${r.slots}`);
  console.log(r.batch.length ? `\nStart now (parallel-safe):` : `\nNothing can start now.`);
  r.batch.forEach(b => console.log(`  ✓ ${b.name}  [${b.risk}]  ${b.branch}${b.hot.length ? `  hot: ${b.hot.join(", ")}` : ""}`));
  if (r.skipped.length) console.log(`\nWaiting:`);
  r.skipped.forEach(s => console.log(`  · ${s.name}: ${s.why.join("; ")}`));
}

function worktreeRoot() {
  const main = mainRoot();
  const tpl = (CFG.git?.worktreeRoot ?? "../{repo}.worktrees").replace("{repo}", path.basename(main));
  // "~/…" means the user's home folder, e.g. "~/.specfort-worktrees/{repo}".
  const home = tpl === "~" || /^~[\\/]/.test(tpl) ? path.join(os.homedir(), tpl.slice(1)) : tpl;
  return path.resolve(main, home);
}

// Commands that prepare a fresh worktree (git.worktreeSetup): "install" (default) = the locked
// install of every root detected in it; "none" (or null/false) = nothing; any other text = that command.
function worktreeSetup(dir) {
  const mode = CFG.git?.worktreeSetup === undefined ? "install" : CFG.git.worktreeSetup;
  if (!mode || mode === "none") return [];
  if (mode !== "install") return [String(mode)];
  return detectStacks(dir).roots.filter(r => r.install).map(r => inDir(r.path, r.install));
}

function cmdWorktree(ref) {
  const it = findItem(ref);
  if (it.location !== "main") die(`${it.name} already lives in worktree ${it.location}`);
  if (it.fm.status !== "approved") die(`${it.name} is "${it.fm.status}" — only approved specs get a worktree`);
  const { skipped } = computeReady(it.name);
  if (skipped.length) die(`${it.name} cannot start: ${skipped[0].why.join("; ")}`);
  const branch = it.fm.branch;
  if (!branch || branch.includes("<")) die("spec has no branch");
  if (tryGit(["rev-parse", "--verify", "--quiet", `refs/heads/${branch}`])) die(`branch ${branch} already exists — resume it or bump attempt`);
  const dest = path.join(worktreeRoot(), it.name);
  if (fs.existsSync(dest)) die(`${dest} already exists`);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  git(["worktree", "add", "-b", branch, dest, DEFAULT_BRANCH]);
  const rel = path.relative(ROOT, it.folder);
  const target = path.join(dest, rel);
  fs.cpSync(it.folder, target, { recursive: true });
  const tracked = tryGit(["ls-files", "--", rel]);
  if (!tracked) fs.rmSync(it.folder, { recursive: true, force: true }); // move untracked drafts
  let spec = fs.readFileSync(path.join(target, "spec.md"), "utf8");
  fs.writeFileSync(path.join(target, "spec.md"), setFrontMatterField(spec, "status", "building"));
  const setup = worktreeSetup(dest);
  console.log(JSON.stringify({ item: it.name, worktree: dest, branch, moved: !tracked, setup }, null, 2));
  if (setup.length) console.log(`\nRun the setup commands above inside ${dest} before building (dependencies are not shared between worktrees).`);
  console.log(`\nNo .env files were copied. If the app needs them, ask the user to provide them in ${dest}.`);
}

function cmdWorktreeRemove(ref) {
  const it = findItem(ref);
  if (it.location === "main") die(`${it.name} has no worktree`);
  const dirty = git(["status", "--porcelain"], { cwd: it.location });
  if (dirty) die(`worktree ${it.location} has uncommitted changes — not removing`);
  git(["worktree", "remove", it.location]);
  console.log(`removed ${it.location}`);
  // Last feature gone → drop the empty worktrees folder too, so nothing is left next to the repo.
  // Compare real paths: git reports them resolved (/private/var/… on macOS), config may go through a symlink.
  const real = (p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };
  const parent = path.dirname(it.location);
  if (real(parent) === real(worktreeRoot()) && fs.existsSync(parent) && !fs.readdirSync(parent).length) {
    fs.rmdirSync(parent);
    console.log(`removed empty ${parent}`);
  }
}

function cmdSet(ref, status) {
  if (!STATUSES.includes(status)) die(`status must be one of: ${STATUSES.join(", ")}`);
  const it = findItem(ref);
  let text = it.text;
  if (status === "approved") { // the gate compares the spec with this hash
    if (!/^approved:/m.test(parseFrontMatter(text).raw)) text = text.replace(/^(status:.*)$/m, "$1\napproved: \"\"");
    text = setFrontMatterField(text, "approved", `"${contractHash(text)}"`);
  }
  fs.writeFileSync(it.specPath, setFrontMatterField(text, "status", status));
  console.log(`${it.name}: ${it.fm.status} → ${status}`);
}

function fingerprint(cwd = process.cwd(), base = DEFAULT_BRANCH) {
  const mb = tryGit(["merge-base", base, "HEAD"], { cwd }) ?? base;
  // Fingerprint covers product code only: workflow paperwork (specs, findings, receipts, board)
  // can change after a gate without making its receipt stale.
  const diff = git(["diff", mb, "--", ".", ":(exclude)factory/work", ":(exclude)factory/history", ":(exclude)factory/board.md"], { cwd });
  const untracked = git(["ls-files", "--others", "--exclude-standard"], { cwd }).split("\n").filter(Boolean)
    .filter(f => !/^factory\/(work|history)\//.test(f) && f !== "factory/board.md").sort();
  const h = createHash("sha256").update(diff);
  for (const f of untracked) { h.update(f); h.update(fs.readFileSync(path.join(cwd, f))); }
  return h.digest("hex").slice(0, 16);
}
function cmdFingerprint(args) {
  const i = args.indexOf("--base");
  console.log(fingerprint(ROOT, i >= 0 ? args[i + 1] : DEFAULT_BRANCH));
}

// ---------- secret scan ----------
const SECRET_RULES = [
  ["private key", /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/],
  ["AWS access key", /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
  ["GitHub token", /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}\b|\bgithub_pat_[A-Za-z0-9_]{60,}\b/],
  ["Stripe live key", /\b(?:sk|rk)_live_[A-Za-z0-9]{20,}\b/],
  ["Slack token", /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/],
  ["Google API key", /\bAIza[0-9A-Za-z_-]{35}\b/],
  ["OpenAI key", /\bsk-(?:proj-)?[A-Za-z0-9_-]{32,}\b/],
  ["Anthropic key", /\bsk-ant-[A-Za-z0-9_-]{32,}\b/],
  ["JWT", /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/],
  ["DB URL with password", /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/[^:\s/]+:[^@\s]{6,}@/],
  ["hard-coded secret", /\b(?:secret|password|passwd|api[_-]?key|access[_-]?token|auth[_-]?token|client[_-]?secret)\b["']?\s*[:=]\s*["'][^"'\s]{12,}["']/i],
];
const PLACEHOLDER = /(example|placeholder|changeme|your[_-]|xxx|<.+>|\$\{|process\.env|dummy|test[_-]?secret|fake)/i;
const SKIP_FILE = /(^|\/)(node_modules|\.git|dist|build|\.next|\.nuxt|\.svelte-kit|coverage|vendor|\.venv|venv|__pycache__|target|\.dart_tool|Pods|\.gradle|bin|obj|storage|tmp)\/|\.(png|jpe?g|gif|webp|ico|pdf|zip|gz|woff2?|ttf|otf|lock|lockb|jar|so|dylib|dll|exe|class)$|(package-lock\.json|pnpm-lock\.yaml|go\.sum|pubspec\.lock|composer\.lock|Gemfile\.lock|poetry\.lock|uv\.lock|packages\.lock\.json)$/;

export function scanText(text, file = "<input>") {
  const hits = [];
  text.split(/\r?\n/).forEach((line, n) => {
    if (/factory-scan:\s*allow/.test(line)) return;
    for (const [name, re] of SECRET_RULES) {
      const m = line.match(re);
      if (m && !(name === "hard-coded secret" && PLACEHOLDER.test(m[0])) && !(name === "DB URL with password" && PLACEHOLDER.test(m[0]))) {
        const v = m[0];
        hits.push({ file, line: n + 1, rule: name, match: v.length > 10 ? `${v.slice(0, 6)}…${v.slice(-2)}` : "…" });
      }
    }
  });
  return hits;
}
function cmdScan(args) {
  let files;
  if (args.includes("--staged")) files = git(["diff", "--cached", "--name-only", "--relative", "--diff-filter=ACM"]).split("\n");
  else if (args.filter(a => !a.startsWith("--")).length) files = args.filter(a => !a.startsWith("--"));
  else files = [...git(["ls-files"]).split("\n"), ...git(["ls-files", "--others", "--exclude-standard"]).split("\n")];
  const hits = [];
  for (const f of files.filter(Boolean)) {
    if (SKIP_FILE.test(f)) continue;
    const abs = path.resolve(f.startsWith("/") ? f : path.join(ROOT, f));
    if (!fs.existsSync(abs) || fs.statSync(abs).isDirectory()) continue;
    const buf = fs.readFileSync(abs);
    if (buf.length > 2_000_000 || buf.includes(0)) continue;
    hits.push(...scanText(buf.toString("utf8"), path.relative(ROOT, abs)));
  }
  // .env files must never be tracked
  const trackedEnv = git(["ls-files"]).split("\n").filter(f => /(^|\/)\.env(\.|$)/.test(f) && !/\.env\.example$/.test(f));
  trackedEnv.forEach(f => hits.push({ file: f, line: 0, rule: "tracked .env file", match: "" }));
  if (!hits.length) { console.log("scan: clean"); return; }
  hits.forEach(h => console.log(`${h.file}:${h.line}  ${h.rule}  ${h.match}`));
  console.log(`\nscan: ${hits.length} possible secret(s). Remove them, or mark a false positive with a "factory-scan: allow" comment.`);
  process.exit(1);
}

// ---------- gate ----------
const stripComments = t => t.replace(/<!--[\s\S]*?-->/g, "");
function parseFindings(text) {
  text = stripComments(text);
  return [...text.matchAll(/^###\s+(F-\d+)\s+\[(P[0-3])\]\s+(open|fixed|closed|accepted)\b/gim)]
    .map(m => ({ id: m[1], sev: m[2].toUpperCase(), status: m[3].toLowerCase() }));
}
// Each "## " section is read by itself: a receipt never takes a neighbour's fingerprint. The last one per gate wins.
export function parseReceipts(text) {
  const out = {};
  for (const section of stripComments(text).split(/^(?=##\s)/m)) {
    const m = section.match(/^##\s+(spec|verify|ui|secure|review|threat)\s+—\s+(pass|fail|changes-requested)/i);
    if (!m) continue;
    const fp = section.match(/Fingerprint:\s*`?([0-9a-f]{8,})`?/i);
    const by = section.match(/Reviewer:\s*`?([\w.-]+)/i);
    out[m[1].toLowerCase()] = { result: m[2].toLowerCase(), fingerprint: fp?.[1] ?? null, reviewer: by?.[1].toLowerCase() ?? null };
  }
  return out;
}
const nulList = (args, cwd) => git([...args, "-z"], { cwd }).split("\0").filter(Boolean);
// Files the branch adds, changes, deletes or moves, and those not committed yet. The item's own paperwork is not code.
function branchFiles(it, cwd) {
  const own = f => f.startsWith(`factory/work/${it.name}/`) || f === "factory/board.md";
  const base = tryGit(["merge-base", DEFAULT_BRANCH, "HEAD"], { cwd }) ?? DEFAULT_BRANCH;
  const uncommitted = [...new Set([...nulList(["diff", "HEAD", "--name-only", "--no-renames"], cwd), ...nulList(["ls-files", "--others", "--exclude-standard"], cwd)])];
  const all = new Set([...nulList(["diff", base, "--name-only", "--no-renames"], cwd), ...nulList(["diff", base, "HEAD", "--name-only", "--no-renames"], cwd), ...uncommitted]);
  return { all: [...all].filter(f => !own(f)), uncommitted: uncommitted.filter(f => !own(f)) };
}
const few = list => list.slice(0, 5).join(", ") + (list.length > 5 ? ` and ${list.length - 5} more` : "");
function cmdGate(ref) {
  const it = findItem(ref);
  const cwd = it.location === "main" ? ROOT : it.location;
  const checks = [];
  const add = (name, ok, detail) => checks.push({ name, ok, detail });
  const risk = it.fm.risk ?? "low";
  const s = steps(it.body);
  add("build steps done", s.total > 0 && s.done === s.total, `${s.done}/${s.total}`);
  const unapproved = approvalProblem(it);
  add("approved spec", !unapproved, unapproved || "unchanged since approval");
  const files = branchFiles(it, cwd);
  const fence = (it.fm.touches ?? []).map(t => globRe(t.replace(/^\.\//, "")));
  const outside = files.all.filter(f => !fence.some(re => re.test(f)));
  add("inside the fence", !outside.length, outside.length ? `outside touches: ${few(outside)}` : `${files.all.length} files`);
  add("all code committed", !files.uncommitted.length, files.uncommitted.length ? `not committed: ${few(files.uncommitted)}` : "yes");
  const q = openQuestions(it.body);
  add("no open questions", q.length === 0, q.length ? `${q.length} open` : "none");
  const blocking = new Set(CFG.security?.blockingSeverities ?? ["P0", "P1"]);
  const fpath = path.join(it.folder, "findings.md");
  const findings = fs.existsSync(fpath) ? parseFindings(fs.readFileSync(fpath, "utf8")) : [];
  const bad = findings.filter(f => blocking.has(f.sev) && (f.status === "open" || f.status === "fixed"));
  add("no blocking findings", bad.length === 0, bad.length ? bad.map(f => `${f.id}[${f.sev}] ${f.status}`).join(", ") : `${findings.length} total`);
  if (risk === "medium" || risk === "high") {
    const tm = path.join(it.folder, "threat-model.md");
    const ok = fs.existsSync(tm) && /\|\s*T1\s*\|/.test(fs.readFileSync(tm, "utf8")) && !/<title>/.test(fs.readFileSync(tm, "utf8"));
    add("threat model", ok, ok ? "present" : "missing or still the template");
  }
  if (String(it.fm.ui) === "true") {
    const ui = path.join(it.folder, "ui.md");
    const txt = fs.existsSync(ui) ? fs.readFileSync(ui, "utf8") : "";
    const ok = /\|\s*UI1\s*\|/.test(txt) && !/<title>/.test(txt);
    add("ui spec", ok, ok ? "present" : txt ? "ui.md is still the template" : "missing ui.md");
  }
  const rpath = path.join(it.folder, "review.md");
  const receipts = fs.existsSync(rpath) ? parseReceipts(fs.readFileSync(rpath, "utf8")) : {};
  const fp = fingerprint(cwd);
  const need = ["verify", "secure"];
  if (String(it.fm.ui) === "true") need.splice(1, 0, "ui");
  if (risk === "high") need.push("review");
  for (const g of need) {
    const r = receipts[g];
    if (!r) { add(`${g} receipt`, false, "missing"); continue; }
    if (r.result !== "pass") { add(`${g} receipt`, false, r.result); continue; }
    // The session that built a high-risk item may not approve it.
    if (g === "review" && !["fresh-session", "codex", "claude"].includes(r.reviewer)) { add("review receipt", false, `signed ${r.reviewer ?? "by nobody"}: run /review ${it.fm.id} in a fresh session or the other tool`); continue; }
    add(`${g} receipt`, r.fingerprint === fp, r.fingerprint === fp ? `current (${fp})` : `stale: ${r.fingerprint} ≠ ${fp}`);
  }
  for (const c of checks) console.log(`${c.ok ? "✓" : "✗"} ${c.name.padEnd(22)} ${c.detail}`);
  const ok = checks.every(c => c.ok);
  console.log(ok ? `\ngate: ${it.name} is ready to ship` : `\ngate: ${it.name} is NOT ready`);
  process.exit(ok ? 0 : 1);
}

function cmdArchive(ref) {
  // Archive the copy that landed on the main checkout (the worktree copy may still exist).
  const it = findItem(ref, itemsIn(mainRoot(), "main"));
  if (path.resolve(ROOT) !== mainRoot()) die("run archive from the main checkout after the merge");
  const date = new Date().toISOString().slice(0, 10);
  const dest = F("history", `${date}-${it.name}`);
  if (fs.existsSync(dest)) die(`${dest} exists`);
  fs.mkdirSync(F("history"), { recursive: true });
  fs.writeFileSync(it.specPath, setFrontMatterField(it.text, "status", "shipped"));
  fs.renameSync(it.folder, dest);
  const bp = F("build-plan.md");
  if (fs.existsSync(bp) && it.fm.kind !== "fix") {
    const id = String(it.fm.id).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const text = fs.readFileSync(bp, "utf8").replace(new RegExp(`^(\\s*-\\s+)\\[ \\](\\s+${id}\\.\\s)`, "m"), "$1[x]$2");
    fs.writeFileSync(bp, text);
  }
  console.log(path.relative(ROOT, dest));
}

function cmdSync() {
  const src = path.join(ROOT, ".claude", "skills");
  const dst = path.join(ROOT, ".agents", "skills");
  if (!fs.existsSync(src)) die(".claude/skills not found");
  if (fs.existsSync(dst) && fs.realpathSync(dst) === fs.realpathSync(src)) return console.log(".agents/skills links to .claude/skills: nothing to copy");
  const POLICY = "policy:\n  allow_implicit_invocation: false\n"; // Codex's switch for "only the user may start this skill"
  const list = (dir) => fs.readdirSync(dir, { withFileTypes: true }).filter(e => e.name !== ".DS_Store")
    .flatMap(e => e.isDirectory() ? list(path.join(dir, e.name)).map(f => `${e.name}/${f}`) : [e.name]);
  const hash = (data) => createHash("sha256").update(data).digest("hex").slice(0, 16);
  const text = (p) => readText(p).replace(/\r\n/g, "\n");
  // A folder is ours when every file in it is as `sync` wrote it (recorded here), as the installer
  // shipped it (its manifest, for copies made before the record existed), or the same as the source now.
  // Anything else may be the user's own Codex skill: a matching name proves nothing.
  const recordPath = path.join(ROOT, ".agents", ".specfort-skills.json");
  const record = readJson(recordPath) ?? {}, next = {};
  const shipped = Object.fromEntries(Object.entries(readJson(F(".factory-manifest.json"))?.files ?? {}).map(([f, h]) => [f.replace(/\\/g, "/"), h]));
  const ours = (name) => {
    const dir = path.join(dst, name);
    if (!fs.lstatSync(dir).isDirectory()) return false; // a file or a link
    return list(dir).every((f) => {
      const p = path.join(dir, f), rel = `${name}/${f}`;
      if (!fs.lstatSync(p).isFile()) return false;
      const now = text(p), source = path.join(src, rel);
      return record[rel] === hash(now) || [hash(now), hash(fs.readFileSync(p))].includes(shipped[`.claude/skills/${rel}`])
        || (fs.existsSync(source) && text(source) === now) || (f === "agents/openai.yaml" && now === POLICY);
    });
  };
  fs.mkdirSync(dst, { recursive: true });
  const names = fs.readdirSync(src).filter(n => fs.statSync(path.join(src, n)).isDirectory()), kept = [];
  const there = fs.readdirSync(dst);
  for (const name of names) {
    const to = path.join(dst, name);
    if (there.includes(name) && !ours(name)) {
      kept.push(name);
      for (const f of Object.keys(record)) if (f.startsWith(`${name}/`)) next[f] = record[f];
      continue;
    }
    fs.rmSync(to, { recursive: true, force: true });
    fs.cpSync(path.join(src, name), to, { recursive: true, dereference: true });
    const policy = path.join(to, "agents", "openai.yaml");
    if (!fs.existsSync(policy) && /^disable-model-invocation:\s*true\s*$/m.test(parseFrontMatter(readText(to, "SKILL.md")).raw)) {
      fs.mkdirSync(path.dirname(policy), { recursive: true });
      fs.writeFileSync(policy, POLICY);
    }
    for (const f of list(to)) next[`${name}/${f}`] = hash(text(path.join(to, f)));
  }
  // Copies of skills that were renamed or removed.
  for (const name of there) if (!names.includes(name) && ours(name) && list(path.join(dst, name)).length) fs.rmSync(path.join(dst, name), { recursive: true });
  fs.writeFileSync(recordPath, JSON.stringify(next, null, 2) + "\n");
  console.log(`mirrored ${names.length - kept.length} skills to .agents/skills`);
  for (const n of kept) console.log(`kept .agents/skills/${n}: it is yours, or you changed it. Codex uses it instead of Specfort's ${n} skill. To get Specfort's, rename or delete it, then run: node scripts/factory.mjs sync`);
}


// ---------- detect: read the project, not a catalogue ----------
// Specfort ships no stack packs. `detect` finds each project root by its manifest, picks the
// package manager from the lockfile that is really there, lists the dependencies the user
// installed, and takes commands from the project's own task definitions (package.json /
// composer / deno scripts, Makefile, justfile, Taskfile). A tool only gets a default command
// when it is installed (a dependency, a config file, or the language's own toolchain).
// factory/config.json → "commands" overrides anything detected, per root.
const WALK_SKIP = new Set(["node_modules", ".git", "vendor", ".venv", "venv", "target", "build", "dist", ".next",
  ".nuxt", ".svelte-kit", ".turbo", ".dart_tool", "Pods", ".gradle", "bin", "obj", "__pycache__", "coverage",
  "storage", "tmp", "log", "factory", ".claude", ".agents", ".github", ".idea", ".vscode", "deps", "_build", ".build"]);
const MOBILE_SUBDIRS = new Set(["android", "ios", "macos", "windows", "linux", "web"]);
const COMMAND_KEYS = ["dev", "build", "lint", "typecheck", "test", "verify"];
const TASK_NAMES = { dev: ["dev", "start", "serve"], build: ["build"], lint: ["lint"],
  typecheck: ["typecheck", "type-check", "check-types", "types", "tsc"], test: ["test", "test:unit", "tests"], verify: ["verify", "ci"] };

const readText = (...p) => { try { return fs.readFileSync(path.join(...p), "utf8"); } catch { return ""; } };
const readJson = (...p) => { try { return JSON.parse(readText(...p)); } catch { return null; } };
const keysOf = (...objs) => objs.flatMap(o => o && typeof o === "object" ? Object.keys(o) : []);

// Names of dependencies declared in TOML (pyproject.toml, Cargo.toml): table keys under
// *dependencies sections, and package names inside dependency arrays (PEP 621 / uv / groups).
export function tomlDeps(text) {
  const out = new Set();
  let section = "", inArr = false;
  const collect = s => {
    for (const m of s.matchAll(/"([^"]*)"|'([^']*)'/g)) {
      const n = (m[1] ?? m[2]).match(/^\s*([A-Za-z0-9][A-Za-z0-9_.-]*)/)?.[1];
      if (n) out.add(n);
    }
    if (s.replace(/"[^"]*"|'[^']*'/g, "").includes("]")) inArr = false;
  };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/(^|\s)#.*$/, "").trim();
    if (!line) continue;
    if (inArr) { collect(line); continue; }
    const sec = line.match(/^\[\[?\s*([^\]]+?)\s*\]\]?$/);
    if (sec) { section = sec[1]; continue; }
    const kv = line.match(/^["']?([\w.-]+)["']?\s*=\s*(.*)$/);
    if (!kv) continue;
    const arraySection = /^(project\.optional-dependencies|dependency-groups)$/.test(section);
    if (!arraySection && /(^|\.)(dev-|build-)?dependencies$/.test(section)) out.add(kv[1]);
    else if ((arraySection || /^(dependencies|requires|dev-dependencies)$/.test(kv[1])) && kv[2].startsWith("[")) { inArr = true; collect(kv[2]); }
  }
  return [...out];
}
const pyName = n => n.toLowerCase().replace(/[_.]+/g, "-");
function yamlKeysUnder(text, keys) { // top-level `key:` blocks → their 2-space child keys
  const out = [];
  let on = false;
  for (const line of text.split(/\r?\n/)) {
    const top = line.match(/^([A-Za-z_][\w-]*):/);
    if (top) { on = keys.includes(top[1]); continue; }
    const child = on && line.match(/^ {2}([A-Za-z_][\w-]*):/);
    if (child) out.push(child[1]);
  }
  return out;
}

// Task runners work in any root, whatever the language — and make an unknown stack usable.
const TASK_RUNNERS = [
  { name: "make", files: ["Makefile", "makefile", "GNUmakefile"], run: "make",
    tasks: t => [...t.matchAll(/^([A-Za-z0-9][\w.-]*)\s*:(?!=)/gm)].map(m => m[1]) },
  { name: "just", files: ["justfile", "Justfile", ".justfile"], run: "just",
    tasks: t => [...t.matchAll(/^@?([A-Za-z0-9][\w-]*)(?:\s+[^:=\n]*)?:(?!=)/gm)].map(m => m[1]) },
  { name: "task", files: ["Taskfile.yml", "Taskfile.yaml"], run: "task", tasks: t => yamlKeysUnder(t, ["tasks"]) },
];

// Ecosystems: how to find a root, its package managers (by lockfile), what it has installed,
// its own scripts, and the commands its toolchain or installed tools give. Nothing per framework.
const has = (ctx, ...names) => names.some(n => ctx.deps.includes(n));
const ECOSYSTEMS = [
  { id: "node", name: "JavaScript / TypeScript", manifests: ["package.json"],
    pms: [
      { name: "pnpm", lockfiles: ["pnpm-lock.yaml"], run: "pnpm", install: "pnpm install --frozen-lockfile", audit: "pnpm audit --prod --audit-level high", add: "pnpm add" },
      { name: "yarn", lockfiles: ["yarn.lock"], run: "yarn", install: "yarn install --frozen-lockfile", audit: "yarn npm audit --environment production --severity high", add: "yarn add" },
      { name: "bun", lockfiles: ["bun.lock", "bun.lockb"], run: "bun run", install: "bun install --frozen-lockfile", audit: null, add: "bun add" },
      { name: "npm", lockfiles: ["package-lock.json", "npm-shrinkwrap.json"], run: "npm run", install: "npm ci", audit: "npm audit --omit=dev --audit-level=high", add: "npm install" },
    ],
    ci: ctx => {
      const node = ["- uses: actions/setup-node@v5", "  with:", "    node-version: 22"];
      if (ctx.pm.name === "bun") return ["- uses: oven-sh/setup-bun@v2"];
      // setup-node v5 turns caching on by itself when package.json names a package manager: keep it explicit.
      if (ctx.pm.name !== "pnpm") return [...node, "    package-manager-cache: false"];
      // pnpm/action-setup needs a version unless package.json pins one in "packageManager".
      const pinned = /^pnpm@/.test(readJson(ctx.root, ctx.pmDir, "package.json")?.packageManager ?? "");
      return ["- uses: pnpm/action-setup@v4", ...(pinned ? [] : ["  with:", "    version: 10"]), ...node, "    cache: pnpm"];
    },
    deps: ctx => { const p = readJson(ctx.abs, "package.json"); return keysOf(p?.dependencies, p?.devDependencies, p?.peerDependencies); },
    scripts: ctx => keysOf(readJson(ctx.abs, "package.json")?.scripts),
    defaults: () => ({}) },
  { id: "deno", name: "Deno", manifests: ["deno.json", "deno.jsonc"],
    pms: [{ name: "deno", lockfiles: ["deno.lock"], run: "deno task", install: "deno install --frozen", audit: null, add: "deno add" }],
    ci: ["- uses: denoland/setup-deno@v2"],
    deps: ctx => keysOf((readJson(ctx.abs, "deno.json") ?? {}).imports),
    scripts: ctx => keysOf((readJson(ctx.abs, "deno.json") ?? {}).tasks),
    defaults: () => ({ lint: "deno lint", typecheck: "deno check .", test: "deno test" }) },
  { id: "python", name: "Python", manifests: ["pyproject.toml", "requirements.txt", "Pipfile", "setup.py"],
    pms: [
      { name: "uv", lockfiles: ["uv.lock"], run: "uv run ", install: "uv sync --locked", audit: "uvx pip-audit", add: "uv add",
        ci: ["- uses: astral-sh/setup-uv@v5"] },
      { name: "poetry", lockfiles: ["poetry.lock"], run: "poetry run ", install: "poetry install --sync", audit: "poetry run pip-audit", add: "poetry add",
        ci: ["- uses: actions/setup-python@v5", "  with:", "    python-version: '3.12'", "- run: pipx install poetry"] },
      { name: "pipenv", lockfiles: ["Pipfile.lock"], run: "pipenv run ", install: "pipenv sync", audit: "pipenv run pip-audit", add: "pipenv install",
        ci: ["- uses: actions/setup-python@v5", "  with:", "    python-version: '3.12'", "- run: pipx install pipenv"] },
      { name: "pip", lockfiles: ["requirements.txt"], run: "", install: "pip install -r requirements.txt", audit: "pip-audit -r requirements.txt", add: "pip install" },
    ],
    ci: ["- uses: actions/setup-python@v5", "  with:", "    python-version: '3.12'"],
    deps: ctx => {
      const req = ctx.files.filter(f => /^requirements.*\.(txt|in)$/.test(f))
        .flatMap(f => readText(ctx.abs, f).split(/\r?\n/).map(l => l.match(/^\s*([A-Za-z0-9][A-Za-z0-9_.-]*)/)?.[1]));
      const pipfile = tomlDeps(readText(ctx.abs, "Pipfile").replace(/^\[(dev-)?packages\]/gm, "[$1dependencies]"));
      return [...new Set([...req, ...tomlDeps(readText(ctx.abs, "pyproject.toml")), ...pipfile].filter(Boolean).map(pyName))];
    },
    scripts: () => [],
    defaults: ctx => ({
      dev: ctx.files.includes("manage.py") ? `${ctx.x}python manage.py runserver` : null,
      lint: has(ctx, "ruff") || ctx.files.includes("ruff.toml") ? `${ctx.x}ruff check .` : has(ctx, "flake8") ? `${ctx.x}flake8` : null,
      typecheck: has(ctx, "mypy") ? `${ctx.x}mypy .` : has(ctx, "pyright") ? `${ctx.x}pyright` : null,
      test: has(ctx, "pytest") ? `${ctx.x}pytest` : ctx.files.includes("manage.py") ? `${ctx.x}python manage.py test` : null,
    }) },
  { id: "php", name: "PHP", manifests: ["composer.json"],
    pms: [{ name: "composer", lockfiles: ["composer.lock"], run: "composer", install: "composer install --no-interaction --prefer-dist", audit: "composer audit --no-dev", add: "composer require" }],
    ci: ["- uses: shivammathur/setup-php@v2", "  with:", "    php-version: '8.3'"],
    deps: ctx => { const p = readJson(ctx.abs, "composer.json"); return keysOf(p?.require, p?.["require-dev"]).filter(n => n.includes("/")); },
    scripts: ctx => keysOf(readJson(ctx.abs, "composer.json")?.scripts),
    defaults: ctx => ({
      dev: ctx.files.includes("artisan") ? "php artisan serve" : null,
      lint: has(ctx, "laravel/pint") ? "./vendor/bin/pint --test" : has(ctx, "friendsofphp/php-cs-fixer") ? "./vendor/bin/php-cs-fixer fix --dry-run" : null,
      typecheck: has(ctx, "phpstan/phpstan", "larastan/larastan") ? "./vendor/bin/phpstan analyse" : has(ctx, "vimeo/psalm") ? "./vendor/bin/psalm" : null,
      test: ctx.files.includes("artisan") ? "php artisan test" : has(ctx, "pestphp/pest") ? "./vendor/bin/pest" : has(ctx, "phpunit/phpunit") ? "./vendor/bin/phpunit" : null,
    }) },
  { id: "ruby", name: "Ruby", manifests: ["Gemfile"],
    pms: [{ name: "bundler", lockfiles: ["Gemfile.lock"], run: "bundle exec ", install: "bundle install", audit: null, add: "bundle add",
      ci: ["- uses: ruby/setup-ruby@v1", "  with:", "    bundler-cache: true"] }],
    deps: ctx => [...readText(ctx.abs, "Gemfile").matchAll(/^\s*gem\s+["']([^"']+)["']/gm)].map(m => m[1]),
    scripts: () => [],
    audit: ctx => has(ctx, "bundler-audit") ? "bundle exec bundle-audit check --update" : null,
    defaults: ctx => {
      const rails = fs.existsSync(path.join(ctx.abs, "bin", "rails"));
      return {
        dev: rails ? "bin/rails server" : null,
        lint: has(ctx, "rubocop", "rubocop-rails-omakase", "standard") ? (has(ctx, "standard") ? "bundle exec standardrb" : "bundle exec rubocop") : null,
        test: has(ctx, "rspec-rails", "rspec") ? "bundle exec rspec" : rails ? "bin/rails test" : null,
      };
    } },
  { id: "go", name: "Go", manifests: ["go.mod"],
    pms: [{ name: "go", lockfiles: ["go.sum", "go.mod"], run: "go", install: "go mod download", audit: "govulncheck ./...", add: "go get" }],
    ci: ["- uses: actions/setup-go@v5", "  with:", "    go-version-file: go.mod"],
    deps: ctx => [...readText(ctx.abs, "go.mod").matchAll(/^\s*(?:require\s+)?([\w.-]+\.[a-z]{2,}\/[^\s]+)\s+v/gm)].map(m => m[1]),
    scripts: () => [],
    defaults: ctx => ({
      lint: ctx.files.some(f => /^\.golangci\.(ya?ml|toml|json)$/.test(f)) ? "golangci-lint run" : "go vet ./...",
      test: "go test ./...", build: "go build ./...",
    }) },
  { id: "rust", name: "Rust", manifests: ["Cargo.toml"], nested: "collapse",
    pms: [{ name: "cargo", lockfiles: ["Cargo.lock"], run: "cargo", install: "cargo fetch --locked", audit: "cargo audit", add: "cargo add" }],
    ci: ["- uses: dtolnay/rust-toolchain@stable"],
    deps: ctx => tomlDeps(readText(ctx.abs, "Cargo.toml")),
    scripts: () => [],
    defaults: () => ({ lint: "cargo clippy --all-targets -- -D warnings", test: "cargo test", build: "cargo build --locked" }) },
  { id: "dart", name: "Dart / Flutter", manifests: ["pubspec.yaml"], ownsPlatformDirs: true,
    pms: [{ name: "pub", lockfiles: ["pubspec.lock"], run: "dart run", install: "dart pub get --enforce-lockfile", audit: null, add: "dart pub add" }],
    ci: ctx => has(ctx, "flutter") ? ["- uses: subosito/flutter-action@v2", "  with:", "    channel: stable"] : ["- uses: dart-lang/setup-dart@v1"],
    install: ctx => has(ctx, "flutter") ? "flutter pub get --enforce-lockfile" : "dart pub get --enforce-lockfile",
    deps: ctx => yamlKeysUnder(readText(ctx.abs, "pubspec.yaml"), ["dependencies", "dev_dependencies"]),
    scripts: () => [],
    defaults: ctx => has(ctx, "flutter")
      ? { dev: "flutter run", lint: "flutter analyze", test: "flutter test" }
      : { lint: "dart analyze", test: "dart test" } },
  { id: "jvm", name: "Java / Kotlin", manifests: ["pom.xml", "build.gradle", "build.gradle.kts", "settings.gradle", "settings.gradle.kts"], nested: "collapse",
    pms: [
      { name: "gradle", lockfiles: ["gradlew", "build.gradle", "build.gradle.kts", "settings.gradle", "settings.gradle.kts"], run: "gradle", install: null, audit: null, add: null },
      { name: "maven", lockfiles: ["mvnw", "pom.xml"], run: "mvn", install: null, audit: null, add: null },
    ],
    ci: ["- uses: actions/setup-java@v4", "  with:", "    distribution: temurin", "    java-version: '21'"],
    deps: ctx => {
      const t = ["pom.xml", "build.gradle", "build.gradle.kts"].map(f => readText(ctx.abs, f)).join("\n");
      return [...new Set([...t.matchAll(/<artifactId>([^<]+)<\/artifactId>|["']([\w.-]+):([\w.-]+)(?::[^"']*)?["']|id\s*\(?\s*["']([\w.-]+)["']/g)]
        .map(m => m[1] ?? (m[3] ? `${m[2]}:${m[3]}` : m[4])))];
    },
    scripts: () => [],
    defaults: ctx => {
      const gradle = ctx.pm.name === "gradle";
      const run = gradle ? (fs.existsSync(path.join(ctx.abs, "gradlew")) ? "./gradlew" : "gradle") : (fs.existsSync(path.join(ctx.abs, "mvnw")) ? "./mvnw" : "mvn");
      if (!gradle) return { test: `${run} test`, verify: `${run} verify` };
      const android = ctx.deps.some(d => /^com\.android\.(application|library)$/.test(d)) ||
        ctx.walk.some(([, names, abs]) => names.some(n => /^build\.gradle/.test(n) && /com\.android\.(application|library)/.test(readText(abs, n))));
      return android ? { build: `${run} assembleDebug`, lint: `${run} lint`, test: `${run} testDebugUnitTest` }
        : { lint: `${run} check -x test`, test: `${run} test`, build: `${run} build -x test` };
    } },
  { id: "dotnet", name: ".NET", manifests: ["*.sln", "*.csproj", "*.fsproj", "*.vbproj"], nested: "collapse",
    pms: [
      { name: "dotnet", lockfiles: ["packages.lock.json"], run: "dotnet", install: "dotnet restore --locked-mode", audit: "dotnet list package --vulnerable --include-transitive", add: "dotnet add package" },
      { name: "dotnet", lockfiles: ["*.sln", "*.csproj", "*.fsproj", "*.vbproj"], run: "dotnet", install: "dotnet restore", audit: "dotnet list package --vulnerable --include-transitive", add: "dotnet add package" },
    ],
    ci: ["- uses: actions/setup-dotnet@v4", "  with:", "    dotnet-version: '8.0.x'"],
    deps: ctx => ctx.files.filter(f => /\.(cs|fs|vb)proj$/.test(f))
      .flatMap(f => [...readText(ctx.abs, f).matchAll(/<PackageReference\s+Include="([^"]+)"/g)].map(m => m[1])),
    scripts: () => [],
    defaults: () => ({ build: "dotnet build", lint: "dotnet format --verify-no-changes", test: "dotnet test --no-build" }) },
  { id: "elixir", name: "Elixir", manifests: ["mix.exs"],
    pms: [{ name: "mix", lockfiles: ["mix.lock"], run: "mix", install: "mix deps.get --check-locked", audit: null, add: null }],
    ci: ["- uses: erlef/setup-beam@v1", "  with:", "    otp-version: '27'", "    elixir-version: '1.17'"],
    deps: ctx => [...readText(ctx.abs, "mix.exs").matchAll(/\{\s*:(\w+)\s*,/g)].map(m => m[1]),
    scripts: () => [],
    audit: ctx => has(ctx, "mix_audit") ? "mix deps.audit" : null,
    defaults: ctx => ({ dev: has(ctx, "phoenix") ? "mix phx.server" : null, lint: has(ctx, "credo") ? "mix credo --strict" : "mix format --check-formatted", test: "mix test" }) },
  { id: "swift", name: "Swift", manifests: ["Package.swift"],
    pms: [{ name: "swiftpm", lockfiles: ["Package.resolved"], run: "swift", install: "swift package resolve", audit: null, add: null }],
    deps: ctx => [...readText(ctx.abs, "Package.swift").matchAll(/\.package\(\s*url:\s*"[^"]*\/([^/"]+?)(?:\.git)?"/g)].map(m => m[1]),
    scripts: () => [],
    defaults: () => ({ build: "swift build", test: "swift test" }) },
];

const UI_EXT = /\.(tsx|jsx|vue|svelte|astro|css|scss|sass|less|html|erb|haml|slim|twig|jinja2?|njk|hbs|liquid|heex|templ|razor|cshtml|xaml|dart|kt|swift)$/;
const TOKEN_FILE = /^(design-tokens?|tokens?|theme|app_theme|colors?|variables)\.[\w.]+$|^tailwind\.config\.\w+$|^globals?\.css$/i;
const ROOT_CONFIG = /^(tsconfig(\.[\w-]+)?\.json|[\w-]+\.config\.(js|cjs|mjs|ts|mts)|settings\.py|appsettings(\.\w+)?\.json|Directory\.(Build|Packages)\.props|application(-\w+)?\.(ya?ml|properties)|schema\.prisma|schema\.rb|structure\.sql|schema\.sql|routes\.rb|AndroidManifest\.xml|Info\.plist)$/;
const MIGRATION_DIR = /^(migrations?|migrate|alembic|Migrations)$/;

function nameMatches(pattern, name) {
  if (!/[*?]/.test(pattern)) return pattern === name;
  return new RegExp(`^${pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".")}$`).test(name);
}
function walkDirs(root, maxDepth = 4) {
  const out = new Map(); // relDir -> { files, dirs }
  const visit = (rel, depth) => {
    let entries;
    try { entries = fs.readdirSync(path.join(root, rel), { withFileTypes: true }); } catch { return; }
    out.set(rel || ".", { files: entries.filter(e => e.isFile()).map(e => e.name), dirs: entries.filter(e => e.isDirectory()).map(e => e.name) });
    if (depth >= maxDepth) return;
    for (const e of entries) if (e.isDirectory() && !WALK_SKIP.has(e.name) && !e.name.startsWith(".")) visit(rel ? `${rel}/${e.name}` : e.name, depth + 1);
  };
  visit("", 0);
  return out;
}
const prefix = (dir, g) => dir === "." ? g : `${dir}/${g}`;
const parentOf = d => d.includes("/") ? d.slice(0, d.lastIndexOf("/")) : ".";
const isUnder = (dir, parent) => parent === "." || dir === parent || dir.startsWith(parent + "/");

function pickTasks(names, run, source, map = TASK_NAMES) {
  const out = {};
  for (const [k, cands] of Object.entries(map)) {
    const hit = cands.find(c => names.includes(c));
    if (hit) out[k] = { cmd: `${run}${run.endsWith(" ") ? "" : " "}${hit}`, source };
  }
  return out;
}

export function detectStacks(root = ROOT, cfg = CFG) {
  const dirs = walkDirs(root);
  const sorted = [...dirs.keys()].sort((a, b) => a.split("/").length - b.split("/").length || a.localeCompare(b));
  const roots = [];
  const overrides = cfg.commands ?? {};

  for (const dir of sorted) {
    const { files } = dirs.get(dir);
    const abs = path.join(root, dir === "." ? "" : dir);
    const parts = dir === "." ? [] : dir.split("/");
    const found = ECOSYSTEMS.filter(e => e.manifests.some(p => files.some(n => nameMatches(p, n))));
    const runner = TASK_RUNNERS.find(t => t.files.some(f => files.includes(f)));
    // A bare task runner in a folder with no manifest is its own root (any language, any build tool),
    // unless it just wraps a parent root.
    const eco = found.length ? found : runner && !roots.some(r => isUnder(dir, r.path)) ? [{ id: runner.name, name: `${runner.name} tasks`, generic: true }] : [];
    for (const e of eco) {
      const ancestor = pred => roots.find(r => r.path !== dir && isUnder(dir, r.path) && pred(r));
      // Platform folders inside a Flutter/React Native app, and sub-modules of one build, belong to their parent.
      if (parts.some(p => MOBILE_SUBDIRS.has(p)) && ancestor(r => r.ownsPlatformDirs)) continue;
      if (e.nested === "collapse" && ancestor(r => r.ecosystem === e.id)) continue;

      // Nearest lockfile in this folder or an ancestor (monorepo workspaces share the root lockfile).
      let pm = null, lockDir = null;
      for (let d = dir; ; d = parentOf(d)) {
        const here = dirs.get(d)?.files ?? [];
        pm = (e.pms ?? []).find(m => m.lockfiles.some(l => here.some(n => nameMatches(l, n))));
        if (pm) { lockDir = d; break; }
        if (d === ".") break;
      }
      const locked = !!pm;
      if (!pm) { pm = e.pms?.at(-1) ?? { name: e.id, run: "", install: null, audit: null, add: null }; lockDir = dir; }

      const ctx = { abs, dir, files, pm, root, pmDir: lockDir === "." ? "" : lockDir, x: pm.run && pm.run.endsWith(" ") ? pm.run : "",
        walk: [...dirs].filter(([d]) => isUnder(d, dir)).map(([d, v]) => [d, v.files, path.join(root, d === "." ? "" : d)]) };
      ctx.deps = e.generic ? [] : [...new Set(e.deps(ctx))].sort();
      const ownsPlatformDirs = !!e.ownsPlatformDirs || (e.id === "node" && has(ctx, "react-native", "expo"));

      // Lowest to highest: toolchain/installed-tool defaults < manifest scripts < task runner < config.
      const cmds = {};
      if (!e.generic) for (const [k, v] of Object.entries(e.defaults(ctx))) if (v) cmds[k] = { cmd: v, source: "toolchain" };
      if (!e.generic) Object.assign(cmds, pickTasks(e.scripts(ctx), pm.run, `${e.manifests[0]} scripts`));
      if (runner) {
        const names = runner.tasks(runner.files.map(f => readText(abs, f)).join("\n"));
        const source = runner.files.find(f => files.includes(f));
        Object.assign(cmds, pickTasks(names, runner.run, source, { ...TASK_NAMES, verify: ["verify", "ci", "check"] }));
      }
      for (const [k, v] of Object.entries(overrides[dir] ?? {})) if (COMMAND_KEYS.includes(k)) cmds[k] = v ? { cmd: v, source: "config" } : undefined;
      const commands = {}, sources = {};
      for (const k of COMMAND_KEYS) if (cmds[k]) { commands[k] = cmds[k].cmd; sources[k] = cmds[k].source; }
      if (!commands.verify) {
        const chain = ["typecheck", "lint", "test", "build"].filter(k => commands[k]);
        if (chain.length) { commands.verify = chain.map(k => commands[k]).join(" && "); sources.verify = "chained"; }
      }

      const owns = lockDir === dir;
      const hot = [
        ...files.filter(n => e.generic ? false : e.manifests.some(p => nameMatches(p, n)) || (e.pms ?? []).some(m => m.lockfiles.includes(n) && !/^(gradlew|mvnw|go\.mod)$/.test(n))),
        ...files.filter(n => ROOT_CONFIG.test(n)),
      ].map(n => prefix(dir, n));
      roots.push({
        path: dir, ecosystem: e.id, name: e.name, packageManager: pm.name, locked,
        dependencies: ctx.deps, commands, commandSources: sources,
        install: owns && locked ? (e.install ? e.install(ctx) : pm.install) ?? null : null,
        audit: owns && locked ? (e.audit ? e.audit(ctx) : pm.audit) ?? null : null,
        lockRoot: lockDir, add: pm.add ?? null, hotFiles: hot,
        ci: { setup: (typeof e.ci === "function" ? e.ci(ctx) : pm.ci ?? e.ci) ?? [] }, ownsPlatformDirs,
      });
    }
  }

  // Repo-wide facts read from the tree: schema/migration folders, UI file types, token files.
  const hotFiles = new Set(roots.flatMap(r => r.hotFiles));
  const uiExt = new Set(), tokenFiles = new Set();
  for (const [dir, { files, dirs: sub }] of dirs) {
    for (const d of sub) if (MIGRATION_DIR.test(d)) hotFiles.add(`${prefix(dir, d)}/**`);
    for (const n of files) {
      if (dir !== "." && ROOT_CONFIG.test(n) && /schema|structure|routes|settings\.py|AndroidManifest|Info\.plist/.test(n)) hotFiles.add(prefix(dir, n));
      const ext = n.match(/(\.blade\.php|\.html\.erb|\.[a-z0-9]+)$/i)?.[1]?.toLowerCase();
      if (ext && (UI_EXT.test(n) || ext === ".blade.php")) uiExt.add(ext);
      if (TOKEN_FILE.test(n)) tokenFiles.add(prefix(dir, n));
    }
    for (const d of sub) if (/^(tokens|design-tokens|theme)$/i.test(d)) tokenFiles.add(`${prefix(dir, d)}/**`);
  }
  if (fs.existsSync(path.join(root, ".env.example"))) hotFiles.add(".env.example");
  return {
    generatedAt: new Date().toISOString(), roots: roots.map(({ ownsPlatformDirs, ...r }) => r),
    hotFiles: [...hotFiles].sort(), uiGlobs: [...uiExt].sort().map(x => `**/*${x}`), tokenFiles: [...tokenFiles].sort(),
  };
}
function haveBinary(bin) {
  try { execFileSync("sh", ["-c", `command -v ${bin.replace(/[^\w.-]/g, "")}`], { stdio: "ignore" }); return true; } catch { return false; }
}
const inDir = (dir, cmd) => dir === "." ? cmd : `(cd ${/^[\w./-]+$/.test(dir) ? dir : JSON.stringify(dir)} && ${cmd})`;

function cmdDetect(args) {
  const st = detectStacks();
  fs.writeFileSync(F("stack.json"), JSON.stringify(st, null, 2) + "\n");
  if (args.includes("--json")) console.log(JSON.stringify(st, null, 2));
  else if (!st.roots.length) console.log("detect: no manifest or task runner found. Tell /onboard how you build and test, or set \"commands\" in factory/config.json.");
  else {
    for (const r of st.roots) {
      const deps = r.dependencies.length ? ` · ${r.dependencies.slice(0, 8).join(", ")}${r.dependencies.length > 8 ? ` +${r.dependencies.length - 8}` : ""}` : "";
      console.log(`\n▸ ${r.path}  ${r.name} · ${r.packageManager}${r.locked ? "" : " (no lockfile)"}${deps}`);
      for (const [k, v] of Object.entries(r.commands)) console.log(`    ${k.padEnd(9)} ${inDir(r.path, v)}   (${r.commandSources[k]})`);
      if (!r.commands.verify) console.log(`    verify    (none — add a test/lint script, or set commands["${r.path}"].verify in config)`);
      if (r.audit) console.log(`    ${"audit".padEnd(9)} ${inDir(r.path, r.audit)}`);
    }
    console.log(`\nwrote factory/stack.json (${st.roots.length} root${st.roots.length === 1 ? "" : "s"})`);
  }
  if (!args.includes("--apply")) return;
  const cfgPath = F("config.json");
  const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
  cfg.hotFiles = [...new Set([...(cfg.hotFiles ?? []), ...st.hotFiles])];
  cfg.security = cfg.security ?? {};
  const audits = st.roots.filter(r => r.audit).map(r => inDir(r.path, r.audit));
  cfg.security.auditCommand = audits.length ? audits.join(" && ") : (cfg.security.auditCommand ?? null);
  if (!cfg.security.sastCommand && haveBinary("semgrep")) cfg.security.sastCommand = "semgrep scan --config auto --error";
  cfg.commands ??= {};
  delete cfg.stacks; // pre-2.0 key
  fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2) + "\n");
  console.log(`applied: ${st.hotFiles.length} hot files, audit: ${cfg.security.auditCommand ?? "none"}, sast: ${cfg.security.sastCommand ?? "none installed"}`);
}

function cmdCi(args) {
  const st = detectStacks(); // always fresh: config "commands" may have changed since the last detect
  const ind = (lines, n) => lines.map(l => " ".repeat(n) + l).join("\n");
  const job = (r, i) => {
    const wd = r.path === "." ? "" : `\n        working-directory: ${r.path}`;
    const steps = [
      "      - uses: actions/checkout@v5",
      r.ci?.setup?.length ? ind(r.ci.setup, 6) : null,
      (() => {
        const owner = r.install ? r : st.roots.find(o => o.path === r.lockRoot && o.install);
        if (!owner) return null;
        const owd = owner.path === "." ? "" : `\n        working-directory: ${owner.path}`;
        return `      - name: Install\n        run: ${owner.install}${owd}`;
      })(),
      r.commands.verify ? `      - name: Verify\n        run: ${r.commands.verify}${wd}` : `      # TODO: no verify command detected for ${r.path}`,
      r.audit ? `      - name: Dependency audit\n        run: ${r.audit}${wd}` : null,
    ].filter(Boolean).join("\n");
    return `  verify-${r.ecosystem}-${i}:\n    name: verify ${r.path} (${r.name})\n    runs-on: ubuntu-latest\n    steps:\n${steps}`;
  };
  const yml = `# Generated by node scripts/factory.mjs ci — review before committing.
name: factory

on:
  pull_request:
  push:
    branches: [${DEFAULT_BRANCH}]

permissions:
  contents: read

jobs:
  secrets:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: actions/setup-node@v5
        with:
          node-version: 22
          package-manager-cache: false
      - name: Factory tests
        run: node --test scripts/test/factory.test.mjs
      - name: Secret scan
        run: node scripts/factory.mjs scan
      - name: Dependency review (new deps on PRs)
        if: github.event_name == 'pull_request'
        uses: actions/dependency-review-action@v4
        with:
          fail-on-severity: high
${st.roots.map(job).join("\n")}
`;
  if (args.includes("--write")) {
    const p = path.join(ROOT, ".github", "workflows", "factory.yml");
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, yml);
    console.log(`wrote ${path.relative(ROOT, p)}`);
  } else console.log(yml);
}

// UI lint: design tokens only, no slop. "ui-lint: allow" on a line skips it.
const UI_RULES = [
  { id: "raw-color", re: /(?:^|[^&\w])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/, only: /\.(css|scss|sass|less)$/, msg: "raw hex color — use a design token" },
  { id: "raw-color", re: /['"`]#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})['"`]/, skip: /\.(css|scss|sass|less)$/, msg: "raw hex color in code — use a token" },
  { id: "raw-color", re: /\b(?:rgba?|hsla?|oklch)\(\s*\d/, msg: "literal color function — use a token" },
  { id: "raw-color", re: /\bColor\(\s*0x[0-9A-Fa-f]{6,8}\s*\)|Color\.from(?:RGBO|ARGB)\(/, msg: "hard-coded Color — use Theme/ColorScheme" },
  { id: "arbitrary", re: /\b(?:bg|text|border|fill|stroke|ring|outline|from|via|to|shadow|decoration)-\[(?:#|rgb|hsl|oklch)/, msg: "Tailwind arbitrary color — add a token" },
  { id: "arbitrary", re: /\b(?:p[trblxy]?|m[trblxy]?|gap|w|h|text|rounded|top|left|right|bottom|leading|tracking)-\[\d+(?:\.\d+)?px\]/, msg: "Tailwind arbitrary size — use the scale" },
  { id: "slop", re: /\bbg-clip-text\b/, msg: "gradient text (anti-slop)" },
  { id: "slop", re: /\b(?:bg-gradient-to|bg-linear-to)-[trbl]{1,2}\b.*\b(?:from-(?:purple|violet|indigo|fuchsia|pink))/, msg: "purple/pink gradient (anti-slop)" },
  { id: "slop", re: /\bbackdrop-blur(?:-\w+)?\b/, msg: "backdrop blur — allowed only where design-system.md says so" },
  { id: "slop", re: /\bshadow-2xl\b/, msg: "heavy shadow — use the elevation scale" },
  { id: "slop", re: /[\u2728\u{1F680}\u{1F525}\u{1F389}\u{1F4A1}]/u, msg: "emoji as decoration/icon (anti-slop)" },
  { id: "copy", re: /['"`>][^'"`<]*\b(?:Unlock|Elevate|Seamless(?:ly)?|Supercharge|Effortless(?:ly)?|Revolutioni[sz]e|Next-level|Game-chang|All-in-one)\b/i, msg: "slop copy word — say what it does" },
  { id: "copy", re: />\s*(?:Submit|Click here)\s*</, msg: "vague button label — use verb + object" },
];
export function uiLintText(text, file) {
  const hits = [];
  text.split(/\r?\n/).forEach((line, i) => {
    if (/ui-lint:\s*allow/.test(line)) return;
    for (const r of UI_RULES) {
      if (r.only && !r.only.test(file)) continue;
      if (r.skip && r.skip.test(file)) continue;
      if (r.re.test(line)) hits.push({ file, line: i + 1, rule: r.id, msg: r.msg });
    }
  });
  return hits;
}
function globRe(g) {
  let re = "";
  for (let i = 0; i < g.length; i++) {
    const c = g[i];
    if (c === "*" && g[i + 1] === "*") { re += "(?:.*/)?"; i++; if (g[i + 1] === "/") i++; else re += "[^/]*"; }
    else if (c === "*") re += "[^/]*";
    else if (c === "?") re += "[^/]";
    else re += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${re}$`);
}
function cmdUiLint(args) {
  const st = detectStacks();
  // factory/config.json → ui.globs / ui.tokenFiles override what detect read from the tree.
  const uiGlobs = CFG.ui?.globs?.length ? CFG.ui.globs : st.uiGlobs.length ? st.uiGlobs
    : ["**/*.tsx", "**/*.jsx", "**/*.vue", "**/*.svelte", "**/*.css", "**/*.scss", "**/*.html", "**/*.dart", "**/*.kt", "**/*.swift"];
  const ui = uiGlobs.map(globRe);
  const tokens = [...(CFG.ui?.tokenFiles ?? []), ...st.tokenFiles].map(globRe);
  let files = args.filter(a => !a.startsWith("--"));
  if (!files.length) {
    const mb = tryGit(["merge-base", DEFAULT_BRANCH, "HEAD"]);
    files = [...(mb ? git(["diff", "--name-only", "--relative", "--diff-filter=ACMR", mb]).split("\n") : []),
      ...git(["ls-files", "--others", "--exclude-standard"]).split("\n")].filter(Boolean);
  }
  const targets = files.map(f => f.replace(/^\.\//, "")).filter(f => ui.some(r => r.test(f)) && !tokens.some(r => r.test(f))
    && !/(^|\/)(tests?|__tests__|spec|stories)\/|\.(test|spec|stories)\./.test(f));
  const hits = [];
  for (const f of new Set(targets)) {
    const abs = path.join(ROOT, f);
    if (fs.existsSync(abs)) hits.push(...uiLintText(fs.readFileSync(abs, "utf8"), f));
  }
  if (!hits.length) { console.log(`ui-lint: clean (${targets.length} UI file${targets.length === 1 ? "" : "s"})`); return; }
  hits.forEach(h => console.log(`${h.file}:${h.line}  [${h.rule}] ${h.msg}`));
  console.log(`\nui-lint: ${hits.length} issue(s). Fix them, or add "ui-lint: allow — <reason>" when design-system.md permits it.`);
  process.exit(1);
}

// ---------- main ----------
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const [cmd, ...args] = process.argv.slice(2);
  switch (cmd) {
    case "board": cmdBoard(); break;
    case "new": cmdNew(args[0]); break;
    case "ready": cmdReady(args.includes("--json")); break;
    case "worktree": cmdWorktree(args[0]); break;
    case "worktree-remove": cmdWorktreeRemove(args[0]); break;
    case "set": cmdSet(args[0], args[1]); break;
    case "fingerprint": cmdFingerprint(args); break;
    case "scan": cmdScan(args); break;
    case "gate": cmdGate(args[0]); break;
    case "archive": cmdArchive(args[0]); break;
    case "sync": cmdSync(); break;
    case "detect": cmdDetect(args); break;
    case "ci": cmdCi(args); break;
    case "ui-lint": cmdUiLint(args); break;
    default:
      { const lines = fs.readFileSync(new URL(import.meta.url), "utf8").split("\n").slice(1); console.log(lines.slice(0, lines.findIndex(l => !l.startsWith("//"))).map(l => l.replace(/^\/\/ ?/, "")).join("\n")); }
      if (cmd && cmd !== "help") process.exit(1);
  }
}
