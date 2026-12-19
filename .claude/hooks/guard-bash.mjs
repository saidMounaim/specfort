#!/usr/bin/env node
// PreToolUse(Bash): block destructive or secret-leaking commands; make the human
// confirm every command that crosses a boundary (push, merge to default, publish…).
import { readEvent, block, ask } from "./lib.mjs";
import { execFileSync } from "node:child_process";

const ev = await readEvent();
const cmd = String(ev?.tool_input?.command ?? "");
if (!cmd) process.exit(0);
const c = cmd.replace(/\s+/g, " ");

// --- never (exit 2) ---
const NEVER = [
  [/\brm\s+(-[a-z]*r[a-z]*f|-[a-z]*f[a-z]*r)[a-z]*\s+(\/|~|\$HOME|\.\.?)(\s|\/?$|\/\*)/i, "recursive delete of /, ~, . or .. is never allowed"],
  [/\b(curl|wget)\b[^|]*\|\s*(sudo\s+)?(ba|z|fi)?sh\b/i, "piping a download into a shell is never allowed"],
  [/\bgit\s+push\b.*(\s--force\b|\s-f\b|\s--force-with-lease\b|\s\+\S)/i, "force-push is never allowed"],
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
for (const [re, what] of ASK) if (re.test(c)) ask(`This will ${what}. Approve only if you asked for it.\nCommand: ${cmd}`);

// Commits/merges on the default branch need a human yes; on feature branches they are fine.
if (/\bgit\s+(commit|merge|rebase|cherry-pick)\b/.test(c)) {
  let branch = "";
  try { branch = execFileSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], { cwd: ev.cwd || process.cwd(), encoding: "utf8" }).trim(); } catch {}
  if (/^(main|master|trunk|develop)$/.test(branch)) ask(`This writes to the default branch "${branch}".\nCommand: ${cmd}`);
}
process.exit(0);
