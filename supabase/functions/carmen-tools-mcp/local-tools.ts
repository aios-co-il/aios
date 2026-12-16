import {
  CURSOR_HANDOFF_TOOLS,
  callCursorHandoffTool,
  isCursorHandoffTool,
} from "./cursor-handoff-tools.ts";
import {
  isTeamMemoryTool,
  TEAM_MEMORY_TOOLS,
  teamMemoryText,
} from "./team-memory.ts";
import type { Ctx } from "./direct-runner.ts";

const MAX_RESULT = 60_000;

/** Tools this server runs itself, without run-ai-agent: Cursor handoff and team memory. */
export const LOCAL_TOOLS = [...CURSOR_HANDOFF_TOOLS, ...TEAM_MEMORY_TOOLS];

export function isLocalTool(name: string): boolean {
  return isCursorHandoffTool(name) || isTeamMemoryTool(name);
}

/** The text an MCP client receives for a local tool call. */
export async function callLocalTool(
  name: string,
  args: Record<string, unknown>,
  ctx: Ctx,
): Promise<string> {
  if (isCursorHandoffTool(name)) {
    const result = await callCursorHandoffTool(name, args, ctx.tenantId);
    return JSON.stringify(result).slice(0, MAX_RESULT);
  }
  return teamMemoryText(ctx, name, args);
}
