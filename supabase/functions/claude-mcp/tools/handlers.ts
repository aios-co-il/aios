import type { ClaudeToolArguments } from "./input.ts";
import { requestDevTaskTool } from "./request-dev-task.ts";
import { askClaudeTool } from "./ask-claude.ts";

/** Runs one tools/call through its tool's handler. */
export async function handleToolCall(
  name: unknown,
  args: ClaudeToolArguments,
  ctx: { tenantId: string | null; agentId: string | null },
): Promise<string> {
  const key = String(name);
  const handler = Object.hasOwn(TOOL_HANDLERS, key)
    ? TOOL_HANDLERS[key]
    : undefined;
  if (handler) {
    return await handler(args, ctx);
  }

  throw new Error(`Unknown tool: ${name}`);
}

/** Each tool's handler, by tool name. */
export const TOOL_HANDLERS: Record<
  string,
  (
    args: ClaudeToolArguments,
    ctx: { tenantId: string | null; agentId: string | null },
  ) => Promise<string>
> = {
  request_dev_task: requestDevTaskTool,
  ask_claude: askClaudeTool,
};
