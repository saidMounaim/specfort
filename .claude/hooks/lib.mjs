// Shared helpers for Factory hooks. Hooks read one JSON event on stdin.
// Exit 2 + stderr = block (the message goes back to the agent).
// JSON on stdout with permissionDecision "ask" = make the human confirm.
// Claude Code (.claude/settings.json) and Codex (.codex/hooks.json, with --codex) run the same hooks.
import fs from "node:fs";
import path from "node:path";

export const CODEX = process.argv.includes("--codex");

// Both tools run the command when a hook crashes, so a crash must block.
for (const e of ["uncaughtException", "unhandledRejection"])
  process.on(e, (err) => block(`the guard failed (${err?.message ?? err}), so this is blocked to stay safe.`));

export async function readEvent() {
  let raw = "";
  for await (const chunk of process.stdin) raw += chunk;
  try { return JSON.parse(raw || "{}"); } catch { block("the guard could not read this tool call, so it is blocked to stay safe."); }
}

export function block(reason) {
  process.stderr.write(`[specfort guard] ${reason}\n`);
  process.exit(2);
}

export function ask(reason) {
  // Codex does not support "ask" in hooks: it would report an error and run the command.
  if (CODEX) block(`${reason}\nCodex cannot ask from a hook, so this is blocked. Do not work around it: ask the user to run it, or make the change, themselves.`);
  if (reason.length > 4000) reason = `${reason.slice(0, 3000)}\n[… ${(reason.length - 3500).toLocaleString("en-US")} characters not shown …]\n${reason.slice(-500)}`;
  // Claude Code runs the command when this JSON is not complete. process.stdout.write can lose the end
  // of a long text at exit. This write waits until all of it is out, and an error here blocks.
  fs.writeFileSync(1, JSON.stringify({
    hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "ask", permissionDecisionReason: `[specfort guard] ${reason}` },
  }));
  process.exit(0);
}

// The same function as in scripts/factory.mjs, so the hook and the gate agree on the fence (a test compares them).
// A copy, because a guard must not depend on the CLI: that one exits when factory/config.json is broken.
export function globRe(g) {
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

// Secret-looking files an agent must never read or write.
export const SECRET_FILE = /(^|\/)(\.env(\.(?!example$)[^/]*)?|\.envrc|[^/]*\.pem|[^/]*\.key|[^/]*\.p12|[^/]*\.pfx|[^/]*\.jks|[^/]*\.keystore|[^/]*\.mobileprovision|id_(rsa|ed25519|ecdsa)[^/]*|\.npmrc|\.pypirc|\.netrc|\.git-credentials|credentials(\.json)?|service-account[^/]*\.json|master\.key|key\.properties|keystore\.properties|local\.properties|secrets\.(ya?ml|json|toml)|\.dev\.vars)$/i;

// Files that hold the rules: a human confirms every change. Hooks count in every folder, because
// Codex runs the nearest ones: a planted copy would replace the real guard.
const HOOK_FILES = /\.claude\/hooks\/.*/.source;
const RULE_FILES = /\.claude\/settings(\.local)?\.json|\.codex\/(?!worktrees\/).*|\.github\/workflows\/.*|\.husky\/.*|factory\/config\.json|factory\/context\/security-standards\.md|AGENTS\.md|factory\/AGENTS\.factory\.md|CLAUDE\.md/.source;
const GUARDRAIL = new RegExp(`^((.*/)?${HOOK_FILES}|${RULE_FILES})$`, "i");
const GUARDRAIL_END = new RegExp(`(^|/)(${HOOK_FILES}|${RULE_FILES})$`, "i"); // a path that ends in one, in a single pass
export const isGuardrail = (rel) => GUARDRAIL.test(rel);
// The same for a path in a shell command, where the folder it runs in is not certain. Whole folders count too.
// Inside the project only the part below its root counts: Codex keeps worktrees in ~/.codex/worktrees.
export function isGuardrailInShell(word, root) {
  if (word.length > 4096) return true; // longer than any real path: don't spend time on it
  if (root && path.isAbsolute(word)) {
    const rel = path.relative(root, word);
    if (rel && !rel.startsWith("..") && !path.isAbsolute(rel)) word = rel;
  }
  const p = path.posix.normalize(word.replace(/\\/g, "/")).replace(/\/+$/, "");
  return GUARDRAIL_END.test(p) || /(^|\/)(\.claude(\/hooks)?|\.codex|\.github(\/workflows)?|\.husky|factory(\/context)?)(\/\*+)?$/i.test(p);
}

// Does a path with shell wildcards (*, ?, [ab], {a,b}) match one of these paths? As in a shell, * skips dotfiles.
const GUARD_PATHS = ["AGENTS.md", "CLAUDE.md", "factory", "factory/config.json", "factory/AGENTS.factory.md", "factory/context", "factory/context/security-standards.md",
  ".claude", ".claude/settings.json", ".claude/settings.local.json", ".claude/hooks", ".claude/hooks/lib.mjs", ".claude/hooks/scan-write.mjs", ".claude/hooks/guard-bash.mjs", ".claude/hooks/guard-files.mjs", ".claude/hooks/guard-agents.mjs",
  ".codex", ".codex/hooks.json", ".github", ".github/workflows", ".github/workflows/factory.yml", ".husky"];
const WILDCARD = /[*?[{]/, MAX_WORDS = 2000, MAX_LETTERS = 1_000_000; // for the whole command, all choices counted
let tried = 0, letters = 0;
export function wildcardHits(word, root) {
  if (!WILDCARD.test(word)) return false;
  if (++tried > MAX_WORDS || word.length > 4096 || letters > MAX_LETTERS) return true; // more than anyone types: ask
  if (root && path.isAbsolute(word)) word = path.relative(root, word);
  const all = expandBraces(word);
  return !all || letters > MAX_LETTERS || all.some((w) => {
    const p = path.posix.normalize(w).replace(/\/+$/, "");
    return isGuardrailInShell(p, root) || GUARD_PATHS.some((f) => matches(p, f));
  });
}
// The same for .env, in any folder.
export function wildcardSecret(word) {
  if (!WILDCARD.test(word) || ++tried > MAX_WORDS || word.length > 4096 || letters > MAX_LETTERS) return false; // wildcardHits asks about these
  return (expandBraces(word) ?? []).some((w) => SECRET_FILE.test(w) || [".env", ".env.local", ".env.production"].some((f) => matches(w.split("/").pop(), f)));
}
// a{b,c} is ab and ac. null when there are too many.
function expandBraces(word) {
  for (let list = [word]; ;) {
    if (list.length > 64) return null;
    let more = false;
    const next = new Set();
    for (const w of list) {
      letters += w.length;
      const m = /\{([^{},]*,[^{}]*)\}/.exec(w);
      if (!m) { next.add(w); continue; }
      more = true;
      for (const part of new Set(m[1].split(","))) next.add(w.slice(0, m.index) + part + w.slice(m.index + m[0].length));
    }
    if (!more) return list;
    list = [...next];
  }
}
// One pattern against one path, letter by letter. Not a regex: a crafted one could take forever, and a guard that hangs does not block.
function matches(pattern, file) {
  const p = pattern.toLowerCase(), f = file.toLowerCase(), tokens = [];
  for (let i = 0; i < p.length; i++) {
    const end = p[i] === "[" ? p.indexOf("]", i + 2) : -1;
    if (p[i] === "*") { if (tokens.at(-1) !== "*") tokens.push("*"); }
    else if (p[i] === "?") tokens.push(() => true);
    else if (end > 0) {
      let set = p.slice(i + 1, end), not = /^[!^]/.test(set);
      if (not) set = set.slice(1);
      if (set.includes("[:")) { set = null; i = p.indexOf("]", end + 1) < 0 ? end : p.indexOf("]", end + 1); } // [[:upper:]]: any letter, to stay strict
      else i = end;
      tokens.push((c) => {
        if (set === null) return true;
        let hit = false;
        for (let k = 0; k < set.length; k++) {
          if (set[k + 1] === "-" && k + 2 < set.length) { hit ||= c >= set[k] && c <= set[k + 2]; k += 2; }
          else hit ||= c === set[k];
        }
        return hit !== not;
      });
    }
    else tokens.push(p[i]);
  }
  let at = new Set([0]);
  const skipStars = (set) => { for (const s of set) if (tokens[s] === "*") set.add(s + 1); return set; };
  skipStars(at);
  for (let i = 0; i < f.length; i++) {
    const c = f[i], literalOnly = c === "/" || (c === "." && (i === 0 || f[i - 1] === "/")), next = new Set();
    for (const s of at) {
      const t = tokens[s];
      if (t === "*") { if (!literalOnly) next.add(s); }
      else if (typeof t === "function" ? !literalOnly && t(c) : t === c) next.add(s + 1);
    }
    if (!next.size) return false;
    at = skipStars(next);
  }
  return at.has(tokens.length);
}
// git.defaultBranch from factory/config.json. A broken file changes nothing: the usual names still count.
export function defaultBranch(root) {
  const file = path.join(root, "factory", "config.json");
  try {
    const stat = fs.statSync(file);
    if (!stat.isFile() || stat.size > 1_000_000) return undefined; // reading a named pipe never ends
    return JSON.parse(fs.readFileSync(file, "utf8")).git.defaultBranch;
  } catch { return undefined; }
}

// Paths named in a Codex apply_patch. null when it is not a patch we can read.
export function patchFiles(text) {
  if (typeof text !== "string" || !text.includes("*** Begin Patch")) return null;
  const files = [...text.matchAll(/^[ \t]*\*\*\* (?:Add File|Update File|Delete File|Move to):(.+)$/gm)].map(m => m[1].trim().replace(/^(["'])(.*)\1$/, "$2")).filter(Boolean);
  return files.length ? files : null;
}

// Every folder above a path that holds factory/config.json, nearest first. Check guard files against all
// of them: anyone can plant that file in a subfolder, so the nearest one alone proves nothing.
export function findRoots(start) {
  const found = [];
  for (let dir = path.resolve(start || process.cwd()); ; dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, "factory", "config.json"))) found.push(dir);
    if (dir === path.dirname(dir)) return found;
  }
}

// The one work item being built in this checkout (status building), if any.
export function activeItem(root) {
  const work = path.join(root, "factory", "work");
  if (!fs.existsSync(work)) return null;
  const hits = [];
  for (const d of fs.readdirSync(work, { withFileTypes: true })) {
    if (!d.isDirectory() || d.name.startsWith("_")) continue;
    const spec = path.join(work, d.name, "spec.md");
    if (!fs.existsSync(spec)) continue;
    const fm = (fs.readFileSync(spec, "utf8").match(/^---\n([\s\S]*?)\n---/) || [])[1] || "";
    const status = (fm.match(/^status:\s*(\S+)/m) || [])[1];
    if (status !== "building") continue;
    const touches = [];
    const block = fm.match(/^touches:[ \t]*(?:#.*)?\n((?:[ \t]+-[ \t]+.*\n?)*)/m);
    if (block) for (const l of block[1].split("\n")) { const m = l.match(/^\s+-\s+["']?([^"'#]+?)["']?\s*(#.*)?$/); if (m) touches.push(m[1].trim()); }
    hits.push({ name: d.name, touches });
  }
  return hits.length === 1 ? hits[0] : null;
}
