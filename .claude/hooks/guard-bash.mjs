#!/usr/bin/env node
// PreToolUse(Bash): block destructive or secret-leaking commands; make the human
// confirm every command that crosses a boundary (push, merge to default, publish…).
import { readEvent, block, ask, CODEX, SECRET_FILE, findRoots, isGuardrailInShell, wildcardHits, wildcardSecret, defaultBranch, patchFiles } from "./lib.mjs";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ev = await readEvent();
const given = ev?.tool_input?.command;
const cmd = Array.isArray(given) && given.every(w => typeof w === "string") ? given.join(" ") : given;
if (typeof cmd !== "string" || !cmd.trim()) block("the guard could not read this command, so it is blocked to stay safe.");
// Checking takes longer the longer a command is, and a guard that runs out of time may not block.
// Not a question: nobody can judge this much text, and padding must not turn a block into one.
const MAX_LENGTH = 65_536;
if (cmd.length > MAX_LENGTH) block(`this command has ${cmd.length.toLocaleString("en-US")} characters, and the guard checks at most ${MAX_LENGTH.toLocaleString("en-US")}. Write long content to a file with the edit tool, or split the command.`);
const c = cmd.replace(/\s+/g, " ");

// --- push or force-push? ---
// Split a script into commands (lists of words) and heredoc bodies, following quotes,
// comments, $(…), `…` and (…). Throws when something does not close.
function readShell(src) {
  const s = src.replace(/\\\r?\n/g, ""), found = [], bodies = [], writes = []; // writes: targets of > and >>
  let i = 0, waiting = [], ticks = false, math = false, background = false;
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
      if (w !== null) { if (target) (target === ">" ? writes : bodies).push(w); else words.push(w); target = false; }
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
        target = ch;
      }
      else if (ch === "&" && s[i] === ">") end(); // &>file
      else if (ch === "\n" && math) throw new Error("multi-line arithmetic");
      else if (/[;&|)\n]/.test(ch)) { next(); if (ch === "&" && s[i] !== "&" && s[i - 2] !== "&") background = true; if (ch === "\n" && waiting.length) heredocs(); }
      else if (/\s/.test(ch)) end();
      else w = (w ?? "") + ch;
    }
    if (close) throw new Error(`open ${close}`);
    next();
  };
  read("");
  if (waiting.length) throw new Error("open heredoc");
  return { found, bodies, writes, background };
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

// --- which files does it write? ---
// Redirects and the usual commands. A script (python, node, make) can still write anywhere: the gate checks the result.
const session = path.resolve(ev.cwd || process.cwd()), roots = findRoots(session);
const MAX_FOLDERS = 20;
const folders = new Set([session]); // where a relative path may start: the session's folder, then every cd
let folder = session, wholeTree = false;
const enter = (args) => { // the words after cd, pushd or popd
  const [to, second] = args.filter(a => !a.startsWith("-"));
  if (!to || second || args.some(a => /^(-|[+-]\d+)$/.test(a))) gitDirs.add(session).add(os.homedir()); // cd -, popd, pushd +1, plain cd, zsh's cd old new
  gitIn(to);
  if (!to || folders.size > MAX_FOLDERS) return;
  folder = path.resolve(folder, to);
  folders.add(folder);
};
const CD = /^(cd|chdir|pushd|popd)$/; // chdir is cd in zsh
const WRITER = /^(tee|sed|perl|cp|mv|rm|unlink|dd|ln|install|rsync|truncate)$/;
const EVERYTHING = /^(\.{1,2}\/?|:\/|\*)$/; // git checkout . brings back old guard files too
const nameOf = (word) => word.split("/").pop();
const inPlace = (args) => args.some(a => /^-[a-zA-Z]*i|^--in-place/.test(a)); // sed -i, perl -pi

// --- what else does each command do? ---
const configured = roots.map(defaultBranch);
const isDefault = (branch) => /^(main|master|trunk|develop)$/.test(branch) || (!!branch && configured.includes(branch));
const isFolder = (p) => path.isAbsolute(p) && (fs.statSync(p, { throwIfNoEntry: false })?.isDirectory() ?? false);
// cd "/full/path" && … : everything after it runs there, so the session's own folder does not count.
// Not when a part runs in the background (cd x && a & b), or when the command cannot be followed:
// CDPATH sends a later cd elsewhere, and ln can turn a folder into a link to the main checkout.
function startFolder() {
  if (process.env.CDPATH || /\b(CDPATH|ln)\b/.test(cmd)) return session;
  const m = /^\s*cd\s+(?:"([^"$`\\]+)"|'([^']+)'|([\w./@+-]+))\s*&&/.exec(cmd), to = m?.[1] ?? m?.[2] ?? m?.[3];
  try { return to && isFolder(to) && !readShell(cmd).background ? path.resolve(to) : session; } catch { return session; }
}
const start = startFolder();
const gitDirs = new Set([start]); // every folder git may run in
// here: a commit that runs in the current folder, not in the one full path given with -C
const seen = { commits: false, here: false, merges: false, toDefault: false, unknownDir: false, dependency: false, printenv: false, risky: "" };
const MAX_LOOKUPS = 2000; // on disk, for the whole command: one can be slow in a deep folder or through links
let lookups = 0;
function gitIn(to) {
  if (!to) return;
  if (/[$*?[{]|^~[^/]/.test(to) || gitDirs.size > 50 || lookups > MAX_LOOKUPS) { seen.unknownDir = true; return; } // cd "$DIR"
  lookups += gitDirs.size;
  let there = false;
  for (const d of [...gitDirs]) {
    const dir = path.resolve(d, to.replace(/^~(?=\/|$)/, os.homedir()));
    if (fs.existsSync(dir)) { gitDirs.add(dir); there = true; }
  }
  if (!there) gitDirs.add(session); // the command may create it first: stay strict
}
function lookAtGit(args) {
  let j = 0;
  const given = []; // the folders in its options
  for (; args[j]?.startsWith("-"); j++) {
    const [, name, value] = /^(-C|--git-dir|--work-tree)(?:=(.*))?$/.exec(args[j]) ?? [];
    if (name) { gitIn(value ?? args[j + 1]); given.push(name === "-C" ? args[j + 1] ?? "" : ""); }
    if (GIT_VALUE.has(args[j])) j++;
  }
  const sub = args[j], rest = args.slice(j + 1), flag = (letter, long) => rest.some(a => a === long || (/^-[a-zA-Z]+$/.test(a) && a.includes(letter)));
  if (/^(commit|merge|rebase|cherry-pick|revert|am)$/.test(sub)) {
    seen.commits = true;
    if (given.length !== 1 || !isFolder(given[0]) || path.resolve(given[0]) === start) seen.here = true;
  }
  if (sub === "merge") seen.merges = true;
  if (sub === "reset" && rest.includes("--hard")) seen.risky = "discard commits/changes (reset --hard)";
  if ((sub === "clean" && flag("f", "--force")) || (sub === "branch" && flag("D")) || (sub === "worktree" && rest[0] === "remove" && flag("f", "--force"))
    || (sub === "checkout" && rest.find(a => a === "--" || !a.startsWith("-")) === "--")) seen.risky = "discard work";
  if (/^(switch|checkout)$/.test(sub) && !rest.includes("--")) { // "-" is the branch before this one: it may be the default
    const to = rest.find(a => a === "-" || !a.startsWith("-"));
    if (to && (isDefault(to) || /^(-|@\{-\d+\})$/.test(to))) seen.toDefault = true;
  }
}
// Options followed by a value. One that is missing here makes the guard ask, not miss a package.
const VALUES = {
  npm: /^(--prefix|-C|-w|--workspace|--registry|--cache|--loglevel|--omit|--include|--tag)$/,
  pnpm: /^(--dir|-C|--filter|-F|--registry|--loglevel)$/,
  yarn: /^(--cwd|--registry)$/,
  bun: /^(--cwd|--filter|--registry)$/,
  pip: /^(-r|--requirement|-c|--constraint|-i|--index-url|--extra-index-url|-f|--find-links|-t|--target|--prefix|--root|--cache-dir)$/,
};
function addsDependency(tool, args) {
  const pip = tool.startsWith("pip"), values = VALUES[pip ? "pip" : tool];
  const next = (j) => { while (args[j]?.startsWith("-") && !(pip && /^(-e|--editable)$/.test(args[j]))) j += values.test(args[j]) ? 2 : 1; return j; };
  let j = next(0);
  if (tool === "yarn" && args[j] === "workspace") j = next(j + 2);
  if (tool === "yarn" && args[j] === "global") j = next(j + 1);
  if (!/^(i|in|ins|inst|insta|instal|isnt|isnta|isntal|isntall|install|it|install-test|add)$/.test(args[j])) return false;
  for (j = next(j + 1); j < args.length; j = next(j + 1)) {
    if (pip && /^(-e|--editable)$/.test(args[j])) j++;
    if (args[j] && !(pip && args[j].startsWith("."))) return true; // pip install . is this project
  }
  return false;
}
function look(words) {
  const run = words.findIndex(w => !/^(\w+=.*|sudo|command|exec|env|nohup|time|xargs)$/.test(w));
  if (run >= 0 && nameOf(words[run]) === "printenv") seen.printenv = true;
  let moves = false; // env -C folder, sudo -D folder
  words.forEach((w, i) => { // 200 words are plenty, and keep long text fast
    const name = nameOf(w), dir = /^GIT_(?:DIR|WORK_TREE)=(.+)$/.exec(w);
    if (dir) gitIn(dir[1]);
    if (/^(env|sudo)$/.test(name)) moves = true;
    const other = moves && /^(?:-[CD](.*)|--chdir(?:=(.*))?)$/.exec(w);
    if (other) gitIn(other[1] || other[2] || words[i + 1]);
    if (/^git(\.exe)?$/i.test(name)) lookAtGit(words.slice(i + 1, i + 200));
    if (name === "gh") lookAtGh(words.slice(i + 1, i + 200));
    if (/^(npm|pnpm|yarn|bun)$/.test(name)) {
      let j = i + 1;
      while (words[j]?.startsWith("-") && j < i + 200) j += VALUES[name].test(words[j]) ? 2 : 1;
      if (words[j] === "publish") seen.risky = "publish a package";
    }
    if (!seen.dependency && /^(npm|pnpm|yarn|bun|pip[\d.]*|pipenv)$/.test(name)) seen.dependency = addsDependency(name, words.slice(i + 1, i + 200));
  });
}
function lookAtGh(args) { // gh -R owner/repo pr merge
  const [group, action] = args.filter((a, i) => !a.startsWith("-") && !/^(-R|--repo)$/.test(args[i - 1]));
  if (group === "release" || (group === "pr" && /^(create|merge)$/.test(action)) || (group === "repo" && /^(delete|edit)$/.test(action))) seen.risky = "GitHub write action";
}

function shellWrites(src, depth = 0) {
  let shell;
  try { if (depth > 3) throw new Error("too deep"); shell = readShell(src); }
  catch { // cannot be followed (a stray quote, prose): every word after a redirect or a writing command, line by line
    return src.split("\n").flatMap((line) => {
      const words = line.replace(/>/g, " > ").split(/[\s"'`;|&<()=]+/).filter(Boolean);
      let git = false, back = false;
      const at = words.findIndex((w) => {
        const name = w.split(/[^\w.-]/).pop();
        if (name === "git") git = true;
        back = git && /^(checkout|restore)$/.test(name);
        return back || w === ">" || WRITER.test(name);
      });
      words.forEach((w, i) => { if (CD.test(w)) enter(words.slice(i + 1, i + 2)); });
      look(words);
      const after = at < 0 ? [] : words.slice(at + 1);
      if (back && after.some(w => EVERYTHING.test(w))) wholeTree = true;
      return after;
    });
  }
  const out = [...shell.writes];
  const nested = (t) => out.push(...shellWrites(t, depth + 1));
  shell.bodies.forEach(nested);
  for (const words of shell.found) {
    // bash -c "…" is a command; a commit message or a pull request text is not
    if (!/^(git (.* )?(commit|tag)|gh) /.test(words.join(" "))) words.filter(w => /[\s>]/.test(w)).forEach(nested);
    look(words);
    const cd = words.findIndex(w => CD.test(w));
    if (cd >= 0) enter(words.slice(cd + 1));
    const f = words.findIndex(w => nameOf(w) === "find");
    if (f >= 0) { // find … -delete, find … -exec rm {} +
      const args = words.slice(f + 1), run = args.findIndex(a => /^-(exec|ok)(dir)?$/.test(a));
      const exec = run < 0 ? [] : args.slice(run + 1), tool = nameOf(exec[0] ?? "");
      if (args.includes("-delete") || /^(ba|z|da)?sh$/.test(tool) || (WRITER.test(tool) && (!/^(sed|perl)$/.test(tool) || inPlace(exec)))) {
        out.push(...args.filter(a => !a.startsWith("-")));
        if (EVERYTHING.test(args[0] ?? "") && !args.some(a => /^-i?(name|path|wholename|regex)$/.test(a))) wholeTree = true;
      }
    }
    const n = words.findIndex(w => nameOf(w) === "git" || WRITER.test(nameOf(w)));
    if (n < 0) continue;
    const name = nameOf(words[n]), rest = words.slice(n + 1), files = rest.filter(a => !a.startsWith("-"));
    if (/^(cp|mv|ln|install)$/.test(name)) rest.forEach((a, i) => { // -t folder
      const m = /^(?:--target-directory(?:=(.+))?|-t(.+)|-[a-zA-Z]*t)$/.exec(a);
      if (m) out.push(m[1] ?? m[2] ?? rest[i + 1] ?? "");
    });
    if (name === "sed" || name === "perl") { if (inPlace(rest)) out.push(...files); }
    else if (["cp", "ln", "install", "rsync"].includes(name)) out.push(...files.slice(-1));
    else if (name === "dd") out.push(...rest.filter(a => a.startsWith("of=")).map(a => a.slice(3)));
    else if (name === "git") {
      const sub = rest.findIndex(a => /^(checkout|restore|rm|mv)$/.test(a));
      if (sub < 0) continue;
      out.push(...files);
      if (rest.slice(sub + 1).some(a => EVERYTHING.test(a))) wholeTree = true;
    }
    else out.push(...files);
  }
  return out;
}
const written = [...shellWrites(cmd), ...(patchFiles(cmd) ?? [])];
const secret = written.find(f => SECRET_FILE.test(f) || wildcardSecret(f)); // rm .env*
if (secret) block(`writing to ${secret} is not allowed: it looks like a secret/credential file. Ask the user to do it, or use .env.example with placeholders.\nCommand: ${cmd}`);

// --- never (exit 2) ---
// The same as /a.*b.*c/ on one line, without its slow search through long text.
function inOrder(...parts) {
  return { test: (s) => parts.every((re) => {
    const m = re.exec(s);
    if (m) s = s.slice(m.index + m[0].length);
    return m;
  }) };
}
const NEVER = [
  [/\brm\s+-(?=[a-z]*r)(?=[a-z]*f)[a-z]+\s+(\/|~|\$HOME|\.\.?)(\s|\/?$|\/\*)/i, "recursive delete of /, ~, . or .. is never allowed"],
  [/\b(curl|wget)\b[^|]*\|\s*(sudo\s+)?(ba|z|fi)?sh\b/i, "piping a download into a shell is never allowed"],
  [/\s--no-verify\b/, "skipping git hooks (--no-verify) is never allowed"],
  [/\bgit\s+config\b.*\bcore\.hooksPath\b/, "changing git hooks path is never allowed"],
  [/(^|[;&|]\s*)(printenv|env)\s*($|[;&|>])/, "dumping the environment would leak secrets into the conversation"],
  [/(^|[;&|(]\s*|\s)(cat|less|more|head|tail|bat|grep|rg|awk|sed|cp|mv|scp|base64|xxd|strings|source|\.|node\s+-e|python3?\s+-c)(?=\s)[^;&|]*?(^|[\s/'"=<])\.env(\.(?!example\b)[\w.-]+)?(?=\s|$|['";&|)])/i, "agents may not read or copy .env files — ask the user for the value you need"],
  [/\b(cat|less|head|tail|cp|scp|base64)\b[^;&|]*(\.pem|\.key|id_rsa|id_ed25519|\.npmrc|\.netrc|\.aws\/credentials)/i, "agents may not read key or credential files"],
  [/\bchmod\s+(-R\s+)?777\b/, "chmod 777 is never allowed"],
  [inOrder(/\bgit\b/i, /\b(commit|tag|notes)\b/i, /(co-authored-by:[^\n]*(claude|anthropic|openai|copilot|gpt|gemini|codex|\bai\b)|generated (by|with) [^\n]*(claude|\bai\b|copilot|codex))/i), "AI attribution (Co-Authored-By: Claude, \"Generated with...\") is never allowed in commits - remove that line"],
  ...[[/co-authored-by:/i, /claude|anthropic|copilot|codex/i], [/generated (by|with) /i, /claude|\bai\b|copilot|codex/i]]
    .map(([mark, name]) => [inOrder(/\bgh\s+pr\s+(create|edit)\b/i, mark, name), "AI attribution is never allowed in pull requests - remove that line"]),
  [/\b(npm|pnpm|yarn)\s+(config\s+set|set)\s+.*(_authToken|registry)/i, "changing registry or auth tokens is never allowed"],
  [/\b(drop\s+(database|schema|table)|truncate\s+table)\b/i, "destructive SQL must be run by the user"],
  [/\b(prisma\s+migrate\s+reset|prisma\s+db\s+push\s+.*--accept-data-loss|artisan\s+(migrate:(fresh|reset|refresh)|db:wipe)|rails\s+db:(drop|reset|schema:load|purge)|rake\s+db:(drop|reset)|manage\.py\s+(flush|reset_db)|alembic\s+downgrade\s+base|dotnet\s+ef\s+database\s+drop|flyway\s+clean|supabase\s+db\s+reset|dropdb\b)/i, "data-destroying migrations/commands must be run by the user"],
  [/\b(cat|less|head|tail|cp|base64)\b[^;&|]*(master\.key|key\.properties|keystore\.properties|\.jks\b|\.keystore\b|credentials\.yml\.enc)/i, "agents may not read signing keys or framework master keys"],
];
for (const [re, why] of NEVER) if (re.test(c)) block(`${why}.\nCommand: ${cmd}`);
if (seen.printenv) block(`printenv would show a secret in the conversation. Ask the user for the value you need.\nCommand: ${cmd}`);

// --- ask the human ---
const ASK = [
  [/\bgit\s+push\b/, "push to a remote"],
  [/\bgh\s+(pr\s+(create|merge)|release|repo\s+(delete|edit))\b/, "GitHub write action"],
  [/\b(npm|pnpm|yarn|bun)\s+publish\b|\bcargo\s+publish\b|\bgem\s+push\b|\btwine\s+upload\b|\b(uv|poetry)\s+publish\b|\b(flutter|dart)\s+pub\s+publish\b|\bdotnet\s+nuget\s+push\b|\bmvn\b.*\bdeploy\b|\bgradlew?\b.*\bpublish\b/, "publish a package"],
  ...[/\b(fastlane|eas\s+submit|xcrun\s+altool)\b/i, inOrder(/\beas\s+build\s+/i, /--auto-submit\b/i), inOrder(/\bflutter\s+build\s+\w+\s+/i, /--release/i, /upload\b/i)]
    .map((re) => [re, "submit an app to a store"]),
  [/\bgit\s+reset\s+--hard\b/, "discard commits/changes (reset --hard)"],
  [/\bgit\s+(clean\s+-[a-z]*f|branch\s+-D|worktree\s+remove\s+.*--force|checkout\s+--\s|restore\s+\.)/, "discard work"],
  [/\b(vercel|netlify|fly|flyctl|railway|wrangler|firebase|heroku|render|amplify|gcloud|az\s+webapp|eb|kamal|cap|dokku|serverless|sls|sst)\b.*\b(deploy|--prod|publish|up)\b/i, "deploy"],
  [/\b(docker\s+push|kubectl\s+(apply|delete)|terraform\s+(apply|destroy))\b/, "infrastructure change"],
  [/\b(npm|pnpm|yarn|bun)\s+(i|install|add)\s+(?!-)\S|\bpip3?\s+install\s+(?!-r\b|-e\s+\.|\.)(?!-)\S|\b(uv|poetry|pipenv)\s+(add|install\s+(?!-)\S)|\bcomposer\s+require\b|\bbundle\s+add\b|\bgem\s+install\b|\bgo\s+get\s+\S|\bcargo\s+(add|install)\b|\b(flutter|dart)\s+pub\s+add\b|\bdotnet\s+add\s+\S*\s*package\b/, "add a new dependency (the spec must justify it)"],
];
if (wholeTree) ask(`This overwrites or deletes every file here, the guard files included. Approve only if you asked for it.\nCommand: ${cmd}`);
if (folders.size > MAX_FOLDERS) ask(`This changes folder too often to see which files it writes. Approve only if you asked for it.\nCommand: ${cmd}`);
const seenFrom = roots.length ? roots : [null, session]; // every root counts: the nearest one may be planted
const startsIn = (word) => /^(\d+|-)$/.test(word) || path.isAbsolute(word) ? [] : [...folders].filter(d => d !== seenFrom.at(-1)).map(d => path.join(d, word)); // 2>&1 is not a file
// Every name is checked from every folder against every root, and anyone can plant roots. So limit the letters to check.
const names = [...new Set(written)], MAX_LETTERS = 10_000_000;
const letters = seenFrom.length * (names.join("").length * (folders.size + 1) + names.length * [...folders].join("").length);
if (letters > MAX_LETTERS) ask(`This writes to more paths than the guard can check. Approve only if you asked for it, or split the command.\nCommand: ${cmd}`);
const guardrails = names.filter(w => [w, ...startsIn(w)].some(p => (path.isAbsolute(p) ? seenFrom : [null]).some(r => isGuardrailInShell(p, r) || wildcardHits(p, r))));
if (guardrails.length) ask(`This writes to ${guardrails.join(", ")}, a guardrail/policy file. Changing it can weaken safety checks. Approve only if you asked for it.\nCommand: ${cmd}`);
if (push) ask(`This will push to a remote. Approve only if you asked for it.\nCommand: ${cmd}`); // git -C dir push, and nested ones
for (const [re, what] of ASK) if (re.test(c)) ask(`This will ${what}. Approve only if you asked for it.\nCommand: ${cmd}`);

if (seen.risky) ask(`This will ${seen.risky}. Approve only if you asked for it.\nCommand: ${cmd}`); // the same, with options between the words
if (seen.dependency) ask(`This will add a new dependency (the spec must justify it). Approve only if you asked for it.\nCommand: ${cmd}`); // options before the name
// In Claude Code, settings.json asks for every merge. Codex does not read that file.
if (CODEX && seen.merges) ask(`This will merge a branch. Approve only if you asked for it.\nCommand: ${cmd}`);

// Commits/merges on the default branch need a human yes; on feature branches they are fine.
// Every folder the command enters counts, and every branch it switches to.
const plainCommit = /\bgit\s+(commit|merge|rebase|cherry-pick)\b/.test(c);
if (seen.commits || plainCommit) {
  if (!seen.here && !plainCommit) gitDirs.delete(start); // every commit names its own folder: git -C "/full/path" commit
  if (seen.toDefault) ask(`This switches to the default branch and writes to it.\nCommand: ${cmd}`);
  const until = Date.now() + 3000; // for all folders together: git can wait forever, on a named pipe for example
  for (const cwd of gitDirs) {
    let branch = "";
    try { branch = execFileSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: Math.max(1, until - Date.now()), killSignal: "SIGKILL" }).trim(); }
    catch (e) { if (e.code === "ETIMEDOUT") ask(`The guard cannot see which branch this writes to: git does not answer in ${cwd}.\nCommand: ${cmd}`); }
    if (isDefault(branch)) ask(`This writes to the default branch "${branch}" (in ${cwd}).\nCommand: ${cmd}`);
  }
  if (seen.unknownDir) ask(`The guard cannot see which folder this commits in, so it may be the default branch. Use the full path instead of a variable.\nCommand: ${cmd}`);
}
process.exit(0);
