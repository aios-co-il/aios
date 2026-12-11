import type { ToolArgs, ToolCtx } from "./contracts.ts";
import {
  recentDispatchContext,
  resolveDispatchMeta,
  teachingBlock,
} from "../dispatch-context.ts";
import { fireCursorAgent, formatDispatchReply } from "../fire.ts";
import { logDispatch } from "../dispatch-log.ts";

/** The ask_cursor tool's schema. */
export const askCursorSchema = {
  name: "ask_cursor",
  description:
    "Ask Cursor (David's Cloud Agent) to perform a NEW research/analysis/planning task — " +
    "may create or follow a coding sticky agent and open a PR. " +
    "Do NOT use for connection tests, pings, or messages into the fixed Cursor Direct chat — " +
    "use get_cursor_direct_session + reply_to_cursor_session instead (no new Background Agent).",
  inputSchema: {
    type: "object",
    properties: {
      request: {
        type: "string",
        description: "What you want Cursor to do, in plain language.",
      },
      context: {
        type: "string",
        description: "Optional extra context or constraints.",
      },
    },
    required: ["request"],
  },
};

/** The ask_cursor tool. */
export async function askCursorTool(
  args: ToolArgs,
  ctx: ToolCtx,
): Promise<string> {
  const request = String(args?.request ?? "").trim();
  if (!request) {
    throw new Error("ask_cursor requires a non-empty 'request'.");
  }
  const context = String(args?.context ?? "").trim();
  const text =
    `[Carmen → Cursor · REQUEST]\n` +
    `Requested by Carmen (AIOS agent), on behalf of David.\n\n` +
    `${request}\n` +
    (context ? `\nContext:\n${context}\n` : ``) +
    (await recentDispatchContext(ctx.tenantId)) +
    teachingBlock(ctx.tenantId);
  const meta = await resolveDispatchMeta(
    ctx.tenantId,
    context,
    request,
    "ask_cursor",
  );
  const fired = await fireCursorAgent(text, {
    name: meta.displayName,
    tenantId: ctx.tenantId,
  });
  await logDispatch({
    tenantId: ctx.tenantId,
    agentId: ctx.agentId,
    tool: "ask_cursor",
    requestText: request,
    context,
    branch: "",
    sessionUrl: fired.url,
    cursorAgentId: fired.id,
    humanTaskId: meta.humanTaskId,
    taskTitle: meta.taskTitle,
    displayName: meta.displayName,
    reused: fired.reused,
  });
  return formatDispatchReply("request", fired);
}
