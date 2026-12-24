#!/usr/bin/env node
// PreToolUse(Agent|Task): Specfort runs everything in the main session.
// Building, every check (spec critique, threat model, verify, UI, security,
// review) and every other command happen here: a subagent re-reads the whole
// project, burns tokens, and runs in the background where the user can't follow it.
import { readEvent, block } from "./lib.mjs";

const ev = await readEvent();
const type = String(ev?.tool_input?.subagent_type ?? "").trim() || "general-purpose";
block(`subagent "${type}" is not allowed: Specfort does all work in the main session. Do it yourself here: follow the build, verify and secure skills in .claude/skills/ and the checklists in .claude/checks/. A high-risk review needs a fresh session: ask the user.`);
