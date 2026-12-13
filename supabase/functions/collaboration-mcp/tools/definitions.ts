// Every tool the collaboration MCP server lists, in the order clients see.

import { SETUP_TOOLS } from "./definitions-setup.ts";
import { WORK_TOOLS } from "./definitions-work.ts";

export const TOOLS = [...SETUP_TOOLS, ...WORK_TOOLS];
