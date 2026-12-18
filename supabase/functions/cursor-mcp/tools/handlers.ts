import type { ToolArgs, ToolCtx } from "./contracts.ts";
import { requestDevTaskTool } from "./request-dev-task.ts";
import { listCursorTaskSessionsTool } from "./list-cursor-task-sessions.ts";
import { getCursorTaskSessionTool } from "./get-cursor-task-session.ts";
import { completeHumanTaskTool } from "./complete-human-task.ts";
import { completeDevTaskTool } from "./complete-dev-task.ts";
import { askCursorTool } from "./ask-cursor.ts";
import { getCursorDirectSessionTool } from "./get-cursor-direct-session.ts";
import { replyToCursorSessionTool } from "./reply-to-cursor-session.ts";
import { replyToAiosSessionTool } from "./reply-to-aios-session.ts";
import { replyToClaudeThreadTool } from "./reply-to-claude-thread.ts";
import { generateCreativeTool } from "./generate-creative.ts";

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
  list_cursor_task_sessions: listCursorTaskSessionsTool,
  get_cursor_task_session: getCursorTaskSessionTool,
  complete_human_task: completeHumanTaskTool,
  complete_dev_task: completeDevTaskTool,
  ask_cursor: askCursorTool,
  get_cursor_direct_session: getCursorDirectSessionTool,
  reply_to_cursor_session: replyToCursorSessionTool,
  reply_to_aios_session: replyToAiosSessionTool,
  reply_to_claude_thread: replyToClaudeThreadTool,
  generate_creative: generateCreativeTool,
};
