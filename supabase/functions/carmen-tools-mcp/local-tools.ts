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
import { BRIDGE_TOOLS, bridgeText, isBridgeTool } from "./bridge.ts";
import type { Ctx } from "./direct-runner.ts";

const MAX_RESULT = 60_000;

/** Tools this server runs itself, without run-ai-agent: Cursor handoff, team memory and the Grok Bot bridge. */
export const LOCAL_TOOLS = [
  ...CURSOR_HANDOFF_TOOLS,
  ...TEAM_MEMORY_TOOLS,
  ...BRIDGE_TOOLS,
];

export function isLocalTool(name: string): boolean {
  return (
    isCursorHandoffTool(name) || isTeamMemoryTool(name) || isBridgeTool(name)
  );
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
  if (isBridgeTool(name)) {
    return bridgeText(ctx, name, args);
  }
  return teamMemoryText(ctx, name, args);
}
