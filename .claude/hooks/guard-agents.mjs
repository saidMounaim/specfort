#!/usr/bin/env node
// PreToolUse(Agent|Task): the only subagent Specfort allows is `builder`.
// Every check (spec critique, threat model, verify, UI, security, review) and
// every other command runs in the main session: each extra agent re-reads the
// whole project and burns tokens.
import { readEvent, block } from "./lib.mjs";

const ev = await readEvent();
const type = String(ev?.tool_input?.subagent_type ?? "").trim();
if (type === "builder") process.exit(0);
block(`subagent "${type || "general-purpose"}" is not allowed. Only /run and /build may launch the \`builder\` agent. Do this work yourself in the main session, following the checklist in .claude/checks/ if it is a check.`);
