import { requestDevTaskTool } from "./request-dev-task.ts";
import { askClaudeTool } from "./ask-claude.ts";

/** Runs one tools/call through its tool's handler. */
export async function handleToolCall(
  name: string,
  args: Record<string, any>,
  ctx: { tenantId: string | null; agentId: string | null },
): Promise<string> {
  const handler = Object.hasOwn(TOOL_HANDLERS, name)
    ? TOOL_HANDLERS[name]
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
    args: Record<string, any>,
    ctx: { tenantId: string | null; agentId: string | null },
  ) => Promise<string>
> = {
  request_dev_task: requestDevTaskTool,
  ask_claude: askClaudeTool,
};
