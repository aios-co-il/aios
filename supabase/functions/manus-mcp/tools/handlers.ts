import {
  prepareManusCall,
  type ManusCall,
  type ToolArgs,
  type ToolCtx,
} from "./contracts.ts";
import { askManusTool } from "./ask-manus.ts";
import { requestDevTaskTool } from "./request-dev-task.ts";

/** Runs one tools/call: resolve the Manus call context, then the tool's handler. */
export async function handleToolCall(
  name: string,
  args: ToolArgs,
  ctx: ToolCtx,
): Promise<string> {
  const call = await prepareManusCall(ctx);
  const handler = Object.hasOwn(TOOL_HANDLERS, name)
    ? TOOL_HANDLERS[name]
    : undefined;
  if (handler) {
    return await handler(args, call);
  }

  throw new Error(`Unknown tool: ${name}`);
}

/** Each tool's handler, by tool name. */
export const TOOL_HANDLERS: Record<
  string,
  (args: ToolArgs, ctx: ManusCall) => Promise<string>
> = {
  ask_manus: askManusTool,
  request_dev_task: requestDevTaskTool,
};
