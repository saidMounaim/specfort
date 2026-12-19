#!/usr/bin/env node
// PostToolUse(Edit|Write|MultiEdit): scan the file just written for secrets.
// Exit 2 sends the warning back to the agent so it removes the secret immediately.
import fs from "node:fs";
import path from "node:path";
import { readEvent } from "./lib.mjs";

const ev = await readEvent();
const file = ev?.tool_input?.file_path;
if (!file) process.exit(0);
const abs = path.resolve(ev.cwd || process.cwd(), file);
if (!fs.existsSync(abs)) process.exit(0);
const buf = fs.readFileSync(abs);
if (buf.length > 2_000_000 || buf.includes(0)) process.exit(0);

const { scanText } = await import(new URL("../../scripts/factory.mjs", import.meta.url));
const hits = scanText(buf.toString("utf8"), file);
if (!hits.length) process.exit(0);
process.stderr.write(`[specfort guard] Possible secret written to ${file}:\n` +
  hits.map(h => `  line ${h.line}: ${h.rule} (${h.match})`).join("\n") +
  `\nReplace it with an environment variable now. If it is a false positive, add a "factory-scan: allow" comment on that line and say why.\n`);
process.exit(2);
