// collaboration-mcp: MCP server where AIOS teammates (codex, cursor, carmen,
// grok) share agents, tasks and messages. The handler lives in handler.ts.

import { handle } from "./handler.ts";

Deno.serve(handle);
