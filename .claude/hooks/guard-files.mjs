#!/usr/bin/env node
// PreToolUse(Read|Edit|Write|MultiEdit|NotebookEdit, and Codex's apply_patch):
//  - never touch secret files (.env, keys, credentials)
//  - guardrail files (settings, hooks, CI security) need a human yes to change
//  - inside a worktree, building an item may only edit paths its spec lists in `touches:`
import fs from "node:fs";
import path from "node:path";
import { readEvent, block, ask, SECRET_FILE, findRoots, activeItem, globRe, isGuardrail, patchFiles } from "./lib.mjs";

const ev = await readEvent();
const tool = ev?.tool_name ?? "";
const input = ev?.tool_input ?? {};
let files = [input.file_path ?? input.notebook_path ?? input.path].filter(Boolean);
if (!files.length) {
  files = patchFiles(input.command);
  if (!files) block(`${tool || "this tool call"}: the guard could not read which files it touches, so it is blocked to stay safe.`);
}

const questions = [];
for (const file of files) {
  const abs = path.resolve(ev.cwd || process.cwd(), file);

  if (SECRET_FILE.test(abs.replace(/\\/g, "/"))) block(`${tool} on ${file} is not allowed: it looks like a secret/credential file. Ask the user for the specific value or use .env.example with placeholders.`);
  if (tool === "Read") continue;

  const roots = findRoots(path.dirname(abs)), from = (root) => path.relative(root, abs).replace(/\\/g, "/");
  const guarded = roots.map(from).find(isGuardrail);
  if (guarded) { questions.push(guarded); continue; }

  // Builder fence (only when exactly one item is being built in this checkout).
  const root = roots.find(r => fs.existsSync(path.join(r, "factory", "work")));
  if (!root) continue;
  const rel = from(root), item = activeItem(root);
  if (!item?.touches.length || rel.startsWith(`factory/work/${item.name}/`)) continue;
  if (/^factory\/(work|history)\//.test(rel)) block(`${rel} belongs to another work item. Only edit factory/work/${item.name}/.`);
  const allowed = item.touches.some(g => globRe(g.replace(/^\.\//, "")).test(rel));
  if (!allowed) block(`${rel} is outside this item's fence (touches: ${item.touches.join(", ")}). Stop and report: the user must approve adding it to the spec's touches: list, which may make this item wait for others.`);
}
if (questions.length) ask(`${questions.join(", ")} is a guardrail/policy file. Changing it can weaken safety checks — approve only if you asked for this change.`);
process.exit(0);
