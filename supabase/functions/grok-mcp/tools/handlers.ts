import type { ToolArgs, ToolCtx } from "./contracts.ts";
import { requestDevTaskTool } from "./request-dev-task.ts";
import { askGrokTool } from "./ask-grok.ts";
import { replyToAiosSessionTool } from "./reply-to-aios-session.ts";

/** Runs one tools/call through its tool's handler. */
export async function handleToolCall(
  name: string,
  args: ToolArgs,
  ctx: ToolCtx,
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
  (args: ToolArgs, ctx: ToolCtx) => Promise<string>
> = {
  request_dev_task: requestDevTaskTool,
  ask_grok: askGrokTool,
  reply_to_aios_session: replyToAiosSessionTool,
};
