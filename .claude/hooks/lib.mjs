// Shared helpers for Factory hooks. Hooks read one JSON event on stdin.
// Exit 2 + stderr = block (the message goes back to the agent).
// JSON on stdout with permissionDecision "ask" = make the human confirm.
import fs from "node:fs";
import path from "node:path";

export async function readEvent() {
  let raw = "";
  for await (const chunk of process.stdin) raw += chunk;
  try { return JSON.parse(raw || "{}"); } catch { return {}; }
}

export function block(reason) {
  process.stderr.write(`[specfort guard] ${reason}\n`);
  process.exit(2);
}

export function ask(reason) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "ask", permissionDecisionReason: `[specfort guard] ${reason}` },
  }));
  process.exit(0);
}

export function globToRegex(g) {
  let re = "";
  const s = g.replace(/^\.\//, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "*" && s[i + 1] === "*") { re += ".*"; i++; if (s[i + 1] === "/") i++; }
    else if (c === "*") re += "[^/]*";
    else if (c === "?") re += "[^/]";
    else re += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${re}$`);
}

// Secret-looking files an agent must never read or write.
export const SECRET_FILE = /(^|\/)(\.env(\.(?!example$)[^/]*)?|\.envrc|[^/]*\.pem|[^/]*\.key|[^/]*\.p12|[^/]*\.pfx|[^/]*\.jks|[^/]*\.keystore|[^/]*\.mobileprovision|id_(rsa|ed25519|ecdsa)[^/]*|\.npmrc|\.pypirc|\.netrc|\.git-credentials|credentials(\.json)?|service-account[^/]*\.json|master\.key|key\.properties|keystore\.properties|local\.properties|secrets\.(ya?ml|json|toml)|\.dev\.vars)$/i;

// Find the project root (folder holding factory/) from a path.
export function findRoot(start) {
  let dir = path.resolve(start || process.cwd());
  while (true) {
    if (fs.existsSync(path.join(dir, "factory", "config.json"))) return dir;
    const up = path.dirname(dir);
    if (up === dir) return null;
    dir = up;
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
