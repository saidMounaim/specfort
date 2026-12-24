#!/usr/bin/env node
// PostToolUse(Edit|Write|MultiEdit, and Codex's apply_patch): scan the files just written for secrets.
// Exit 2 sends the warning back to the agent so it removes the secret immediately.
import fs from "node:fs";
import path from "node:path";
import { readEvent, patchFiles } from "./lib.mjs";

const ev = await readEvent();
const input = ev?.tool_input ?? {};
const files = input.file_path ? [input.file_path] : patchFiles(input.command) ?? [];
const { scanText } = await import(new URL("../../scripts/factory.mjs", import.meta.url));

const found = [];
for (const file of files) {
  const abs = path.resolve(ev.cwd || process.cwd(), file);
  if (!fs.existsSync(abs)) continue;
  const buf = fs.readFileSync(abs);
  if (buf.length > 2_000_000 || buf.includes(0)) continue;
  const hits = scanText(buf.toString("utf8"), file);
  if (hits.length) found.push(`Possible secret written to ${file}:\n` + hits.map(h => `  line ${h.line}: ${h.rule} (${h.match})`).join("\n"));
}
if (!found.length) process.exit(0);
process.stderr.write(`[specfort guard] ${found.join("\n")}\nReplace it with an environment variable now. If it is a false positive, add a "factory-scan: allow" comment on that line and say why.\n`);
process.exit(2);
