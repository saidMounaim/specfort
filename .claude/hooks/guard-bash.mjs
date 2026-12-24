#!/usr/bin/env node
// PreToolUse(Bash): block destructive or secret-leaking commands; make the human
// confirm every command that crosses a boundary (push, merge to default, publish…).
import { readEvent, block, ask } from "./lib.mjs";
import { execFileSync } from "node:child_process";

const ev = await readEvent();
const cmd = String(ev?.tool_input?.command ?? "");
if (!cmd) process.exit(0);
const c = cmd.replace(/\s+/g, " ");

// --- push or force-push? ---
// Split a script into commands (lists of words) and heredoc bodies, following quotes,
// comments, $(…), `…` and (…). Throws when something does not close.
function readShell(src) {
  const s = src.replace(/\\\r?\n/g, ""), found = [], bodies = [];
  let i = 0, waiting = [], ticks = false, math = false;
  const heredocs = () => { // at a line's end: take the bodies announced on it
    for (const { tag, tabs } of waiting) {
      const start = i;
      let done = false;
      while (i < s.length && !done) {
        const nl = s.indexOf("\n", i), stop = nl < 0 ? s.length : nl, line = s.slice(i, stop);
        if ((tabs ? line.replace(/^\t+/, "") : line) === tag) { bodies.push(s.slice(start, i)); done = true; }
        i = nl < 0 ? stop : stop + 1;
      }
      if (!done) throw new Error("open heredoc");
    }
    waiting = [];
  };
  const read = (close) => {
    let words = [], w = null, target = false;
    const end = () => { // a redirect's target is not an argument, but <<< "…" can feed a shell
      if (w !== null) { if (target) bodies.push(w); else words.push(w); target = false; }
      w = null;
    };
    const next = () => { end(); target = false; if (words.length) found.push(words); words = []; };
    const inner = (until) => { // in $((1<<2)), << is not a heredoc
      const was = math;
      math = until === ")" && s[i - 2] === "$" && s[i] === "(";
      read(until);
      math = was;
      w = (w ?? "") + "$()";
    };
    const dollar = () => { // $'…' and $"…": the $ belongs to the quote, not to the word
      const yes = s[i - 2] === "$" && s[i - 3] !== "\\";
      w = yes ? w.slice(0, -1) : w ?? "";
      return yes;
    };
    const tick = () => { ticks = true; inner("`"); ticks = false; };
    while (i < s.length) {
      const ch = s[i++];
      if (ch === close) { next(); return; }
      if (ch === "'") {
        const ansi = dollar(); // $'…' has backslash escapes, '…' has none
        while (i < s.length && s[i] !== "'") {
          const code = ansi && s[i] === "\\" && /^\\(?:x([\da-f]{1,2})|u([\da-f]{1,4})|U([\da-f]{1,8})|([0-7]{1,3}))/i.exec(s.slice(i, i + 10));
          if (code) { w += String.fromCodePoint(code[4] ? parseInt(code[4], 8) : parseInt(code[1] ?? code[2] ?? code[3], 16)); i += code[0].length; continue; }
          if (ansi && s[i] === "\\") i++;
          w += s[i++] ?? "";
        }
        if (i++ >= s.length) throw new Error("open quote");
      } else if (ch === '"') {
        dollar();
        while (i < s.length && s[i] !== '"') {
          const d = s[i++];
          if (d === "\\") w += s[i++] ?? "";
          else if (d === "$" && s[i] === "(") { i++; inner(")"); }
          else if (d === "`" && !ticks) tick();
          else w += d;
        }
        if (i++ >= s.length) throw new Error("open quote");
      }
      else if (ch === "\\") w = (w ?? "") + (s[i++] ?? "");
      else if (ch === "`") tick();
      else if (ch === "(") { if (/[$<>]$/.test(w?.slice(-1) ?? "")) inner(")"); else { next(); read(")"); } }
      else if (ch === "#" && w === null) { // quotes mean nothing in a comment; its words still count, to stay strict
        const nl = s.indexOf("\n", i), stop = nl < 0 ? s.length : nl;
        for (const x of s.slice(i, stop).split(/\s+/)) if (x) words.push(x);
        i = stop;
      }
      else if (ch === "<" && !math && s[i] === "<" && s[i + 1] !== "<" && s[i - 2] !== "<") {
        const m = /^<(-?)[ \t]*(?:'([^'\n]+)'|"([^"\n]+)"|\\?([^\s;&|()<>'"`]+))/.exec(s.slice(i, i + 200));
        if (!m) throw new Error("heredoc");
        waiting.push({ tag: m[2] ?? m[3] ?? m[4], tabs: m[1] === "-" });
        i += m[0].length;
        end();
      }
      else if ((ch === "<" || ch === ">") && !math && s[i] !== "(") { // 2>&1, >file, <<< "…"
        if (/^\d+$/.test(w ?? "")) w = null;
        end();
        i += /^(?:<<|[>&|])?/.exec(s.slice(i, i + 2))[0].length;
        target = true;
      }
      else if (ch === "&" && s[i] === ">") end(); // &>file
      else if (ch === "\n" && math) throw new Error("multi-line arithmetic");
      else if (/[;&|)\n]/.test(ch)) { next(); if (ch === "\n" && waiting.length) heredocs(); }
      else if (/\s/.test(ch)) end();
      else w = (w ?? "") + ch;
    }
    if (close) throw new Error(`open ${close}`);
    next();
  };
  read("");
  if (waiting.length) throw new Error("open heredoc");
  return { found, bodies };
}
// For text that cannot be followed: any force flag anywhere after a push counts.
function strictPush(text) {
  const t = text.replace(/\\\r?\n|\$(?=["'])|["'\\]/g, ""); // pu"sh" is push
  const git = t.search(/\bgit(\.exe)?\s/i);
  if (git < 0) return "";
  const rest = t.slice(git), push = rest.search(/\bpush\b/);
  if (push < 0) return "";
  return /\s(--for|-[a-z0-9]*f|\+\S)/i.test(rest.slice(push + 4)) ? "force" : "push";
}
const GIT_VALUE = new Set(["-C", "-c", "--git-dir", "--work-tree", "--namespace", "--config-env", "--super-prefix", "--attr-source"]); // options followed by a value
// "" | "push" | "force"
function pushKind(src, depth = 0) {
  if (depth > 3) return strictPush(src);
  let shell;
  try { shell = readShell(src); } catch { return strictPush(src); }
  let kind = "";
  const add = (k) => { if (k === "force" || !kind) kind = k; };
  for (const body of shell.bodies) add(pushKind(body, depth + 1));
  for (const words of shell.found) for (let n = 0; n < words.length; n++) {
    if (/\s/.test(words[n])) add(pushKind(words[n], depth + 1)); // bash -c "…", eval '…'
    if (!/(^|\/)git(\.exe)?$/i.test(words[n])) continue;
    let j = n + 1;
    while (words[j]?.startsWith("-")) j += GIT_VALUE.has(words[j]) ? 2 : 1;
    if (words[j] !== "push") continue;
    add(words.slice(j + 1).some(a => a.startsWith("--for") || /^-[^-o]*f/.test(a) || a.startsWith("+")) ? "force" : "push");
  }
  return kind;
}
const push = pushKind(cmd);
if (push === "force") block(`force-push is never allowed.\nCommand: ${cmd}`);

// --- never (exit 2) ---
const NEVER = [
  [/\brm\s+(-[a-z]*r[a-z]*f|-[a-z]*f[a-z]*r)[a-z]*\s+(\/|~|\$HOME|\.\.?)(\s|\/?$|\/\*)/i, "recursive delete of /, ~, . or .. is never allowed"],
  [/\b(curl|wget)\b[^|]*\|\s*(sudo\s+)?(ba|z|fi)?sh\b/i, "piping a download into a shell is never allowed"],
  [/\s--no-verify\b/, "skipping git hooks (--no-verify) is never allowed"],
  [/\bgit\s+config\b.*\bcore\.hooksPath\b/, "changing git hooks path is never allowed"],
  [/(^|[;&|]\s*)(printenv|env)\s*($|[;&|>])/, "dumping the environment would leak secrets into the conversation"],
  [/(^|[;&|(]\s*|\s)(cat|less|more|head|tail|bat|grep|rg|awk|sed|cp|mv|scp|base64|xxd|strings|source|\.|node\s+-e|python3?\s+-c)(?=\s)[^;&|]*?(^|[\s/'"=<])\.env(\.(?!example\b)[\w.-]+)?(?=\s|$|['";&|)])/i, "agents may not read or copy .env files — ask the user for the value you need"],
  [/\b(cat|less|head|tail|cp|scp|base64)\b[^;&|]*(\.pem|\.key|id_rsa|id_ed25519|\.npmrc|\.netrc|\.aws\/credentials)/i, "agents may not read key or credential files"],
  [/\bchmod\s+(-R\s+)?777\b/, "chmod 777 is never allowed"],
  [/\bgit\b.*\b(commit|tag|notes)\b[\s\S]*(co-authored-by:[^\n]*(claude|anthropic|openai|copilot|gpt|gemini|codex|\bai\b)|generated (by|with) [^\n]*(claude|\bai\b|copilot|codex))/i, "AI attribution (Co-Authored-By: Claude, \"Generated with...\") is never allowed in commits - remove that line"],
  [/\bgh\s+pr\s+(create|edit)\b[\s\S]*(co-authored-by:[^\n]*(claude|anthropic|copilot|codex)|generated (by|with) [^\n]*(claude|\bai\b|copilot|codex))/i, "AI attribution is never allowed in pull requests - remove that line"],
  [/\b(npm|pnpm|yarn)\s+(config\s+set|set)\s+.*(_authToken|registry)/i, "changing registry or auth tokens is never allowed"],
  [/\b(drop\s+(database|schema|table)|truncate\s+table)\b/i, "destructive SQL must be run by the user"],
  [/\b(prisma\s+migrate\s+reset|prisma\s+db\s+push\s+.*--accept-data-loss|artisan\s+(migrate:(fresh|reset|refresh)|db:wipe)|rails\s+db:(drop|reset|schema:load|purge)|rake\s+db:(drop|reset)|manage\.py\s+(flush|reset_db)|alembic\s+downgrade\s+base|dotnet\s+ef\s+database\s+drop|flyway\s+clean|supabase\s+db\s+reset|dropdb\b)/i, "data-destroying migrations/commands must be run by the user"],
  [/\b(cat|less|head|tail|cp|base64)\b[^;&|]*(master\.key|key\.properties|keystore\.properties|\.jks\b|\.keystore\b|credentials\.yml\.enc)/i, "agents may not read signing keys or framework master keys"],
];
for (const [re, why] of NEVER) if (re.test(c)) block(`${why}.\nCommand: ${cmd}`);

// --- ask the human ---
const ASK = [
  [/\bgit\s+push\b/, "push to a remote"],
  [/\bgh\s+(pr\s+(create|merge)|release|repo\s+(delete|edit))\b/, "GitHub write action"],
  [/\b(npm|pnpm|yarn|bun)\s+publish\b|\bcargo\s+publish\b|\bgem\s+push\b|\btwine\s+upload\b|\b(uv|poetry)\s+publish\b|\b(flutter|dart)\s+pub\s+publish\b|\bdotnet\s+nuget\s+push\b|\bmvn\b.*\bdeploy\b|\bgradlew?\b.*\bpublish\b/, "publish a package"],
  [/\b(fastlane|eas\s+(submit|build\s+.*--auto-submit)|xcrun\s+altool|flutter\s+build\s+\w+\s+.*--release.*upload)\b/i, "submit an app to a store"],
  [/\bgit\s+reset\s+--hard\b/, "discard commits/changes (reset --hard)"],
  [/\bgit\s+(clean\s+-[a-z]*f|branch\s+-D|worktree\s+remove\s+.*--force|checkout\s+--\s|restore\s+\.)/, "discard work"],
  [/\b(vercel|netlify|fly|flyctl|railway|wrangler|firebase|heroku|render|amplify|gcloud|az\s+webapp|eb|kamal|cap|dokku|serverless|sls|sst)\b.*\b(deploy|--prod|publish|up)\b/i, "deploy"],
  [/\b(docker\s+push|kubectl\s+(apply|delete)|terraform\s+(apply|destroy))\b/, "infrastructure change"],
  [/\b(npm|pnpm|yarn|bun)\s+(i|install|add)\s+(?!-)\S|\bpip3?\s+install\s+(?!-r\b|-e\s+\.|\.)(?!-)\S|\b(uv|poetry|pipenv)\s+(add|install\s+(?!-)\S)|\bcomposer\s+require\b|\bbundle\s+add\b|\bgem\s+install\b|\bgo\s+get\s+\S|\bcargo\s+(add|install)\b|\b(flutter|dart)\s+pub\s+add\b|\bdotnet\s+add\s+\S*\s*package\b/, "add a new dependency (the spec must justify it)"],
];
if (push) ask(`This will push to a remote. Approve only if you asked for it.\nCommand: ${cmd}`); // git -C dir push, and nested ones
for (const [re, what] of ASK) if (re.test(c)) ask(`This will ${what}. Approve only if you asked for it.\nCommand: ${cmd}`);

// Commits/merges on the default branch need a human yes; on feature branches they are fine.
if (/\bgit\s+(commit|merge|rebase|cherry-pick)\b/.test(c)) {
  let branch = "";
  try { branch = execFileSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], { cwd: ev.cwd || process.cwd(), encoding: "utf8" }).trim(); } catch {}
  if (/^(main|master|trunk|develop)$/.test(branch)) ask(`This writes to the default branch "${branch}".\nCommand: ${cmd}`);
}
process.exit(0);
