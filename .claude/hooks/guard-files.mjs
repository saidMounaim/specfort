#!/usr/bin/env node
// PreToolUse(Read|Edit|Write|MultiEdit|NotebookEdit):
//  - never touch secret files (.env, keys, credentials)
//  - guardrail files (settings, hooks, CI security) need a human yes to change
//  - inside a worktree, building an item may only edit paths its spec lists in `touches:`
import path from "node:path";
import { readEvent, block, ask, SECRET_FILE, findRoot, activeItem, globToRegex } from "./lib.mjs";

const ev = await readEvent();
const tool = ev?.tool_name ?? "";
const file = ev?.tool_input?.file_path ?? ev?.tool_input?.notebook_path ?? ev?.tool_input?.path;
if (!file) process.exit(0);
const abs = path.resolve(ev.cwd || process.cwd(), file);
const base = abs.replace(/\\/g, "/");

if (SECRET_FILE.test(base)) block(`${tool} on ${file} is not allowed: it looks like a secret/credential file. Ask the user for the specific value or use .env.example with placeholders.`);

const isWrite = tool !== "Read";
if (!isWrite) process.exit(0);

const root = findRoot(path.dirname(abs));
if (!root) process.exit(0);
const rel = path.relative(root, abs).replace(/\\/g, "/");
if (rel.startsWith("..")) block(`${tool} outside the project (${abs}) is not allowed.`);

const GUARDRAILS = [/^\.claude\/settings(\.local)?\.json$/, /^\.claude\/hooks\//, /^\.github\/workflows\//, /^\.husky\//, /^factory\/config\.json$/, /^factory\/context\/security-standards\.md$/, /^AGENTS\.md$/, /^factory\/AGENTS\.factory\.md$/, /^CLAUDE\.md$/];
if (GUARDRAILS.some(re => re.test(rel))) ask(`${rel} is a guardrail/policy file. Changing it can weaken safety checks — approve only if you asked for this change.`);

// Builder fence (only when exactly one item is being built in this checkout).
const item = activeItem(root);
if (item && item.touches.length) {
  if (rel.startsWith(`factory/work/${item.name}/`)) process.exit(0);
  if (/^factory\/(work|history)\//.test(rel)) block(`${rel} belongs to another work item. Only edit factory/work/${item.name}/.`);
  const allowed = item.touches.some(g => globToRegex(g).test(rel) || rel === g.replace(/^\.\//, ""));
  if (!allowed) block(`${rel} is outside this item's fence (touches: ${item.touches.join(", ")}). Stop and report: the orchestrator or user must add it to the spec's touches: list, which may serialize this item with others.`);
}
process.exit(0);
