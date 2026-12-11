import type { ToolArgs, ToolCtx } from "./contracts.ts";
import { replyViaChannel } from "../webhook.ts";
import {
  logDispatch,
  recentDispatchContext,
  teachingBlock,
} from "../dispatch-context.ts";
import { fireGrokAgent } from "../fire.ts";

/** The request_dev_task tool's schema. */
export const requestDevTaskSchema = {
  name: "request_dev_task",
  description:
    "Send a software-development task to Grok Bot (David's Grok-powered Cloud Agent). " +
    "Grok reads the AIOS repository, implements the change on a branch, and opens a pull request — " +
    "the same way David asks Grok Bot to fix a bug or build a feature. " +
    "Use for bug fixes, new features, refactors, edge-function changes, DB/ops fixes, or config work. " +
    "Asynchronous: returns a session URL to track progress; the PR appears once Grok finishes. " +
    "Write the task clearly and self-contained, like a ticket for a senior engineer.",
  inputSchema: {
    type: "object",
    properties: {
      task: {
        type: "string",
        description:
          "Clear, self-contained description of the development work to perform.",
      },
      branch: {
        type: "string",
        description: "Optional base branch (startingRef). Default: main.",
      },
      context: {
        type: "string",
        description:
          "Optional extra context: error logs, file paths, links, constraints, acceptance criteria.",
      },
      reply_via: {
        type: "string",
        enum: ["carmen", "cursor"],
        description:
          "Who should receive Grok's reply when done. Use cursor when Cursor Cloud Agent called this tool; default carmen.",
      },
      session_id: {
        type: "string",
        description:
          "When reply_via=cursor: the live Cursor chat bc-… to reply into (Grok Bot Direct). Do not omit if you want the reply in THIS chat.",
      },
    },
    required: ["task"],
  },
};

/** The request_dev_task tool. */
export async function requestDevTaskTool(
  args: ToolArgs,
  ctx: ToolCtx,
): Promise<string> {
  const task = String(args?.task ?? "").trim();
  if (!task) {
    throw new Error("request_dev_task requires a non-empty 'task'.");
  }
  const branch = String(args?.branch ?? "").trim();
  const context = String(args?.context ?? "").trim();
  const replyVia = replyViaChannel(args?.reply_via);
  const sessionId = String(args?.session_id ?? "").trim();
  const recent = await recentDispatchContext(ctx.tenantId);
  const text =
    `[${replyVia === "cursor" ? "Cursor" : "Carmen"} → Grok Bot · DEV TASK]\n` +
    `Requested by ${replyVia === "cursor" ? "Cursor Cloud Agent" : "Carmen (AIOS agent)"}, on behalf of David.\n\n` +
    `Task:\n${task}\n` +
    (branch ? `\nBase/target branch: ${branch}\n` : ``) +
    (context ? `\nContext:\n${context}\n` : ``) +
    `\nPlease implement this in the AIOS codebase and open a pull request when done.` +
    recent +
    teachingBlock(ctx.tenantId);
  const webhookContext = [context, branch ? `branch: ${branch}` : "", recent]
    .filter(Boolean)
    .join("\n\n");
  const { url, id, reused, viaWebhook } = await fireGrokAgent(text, {
    name: `Carmen → Grok DEV: ${task.slice(0, 50)}`,
    startingRef: branch || undefined,
    tenantId: ctx.tenantId,
    task,
    context: webhookContext,
    tool: "request_dev_task",
    replyVia,
    sessionId,
  });
  await logDispatch({
    tenantId: ctx.tenantId,
    agentId: ctx.agentId,
    tool: "request_dev_task",
    requestText: task,
    context,
    branch,
    sessionUrl: url,
    cursorAgentId: id,
  });
  return viaWebhook
    ? `✅ שלחתי את המשימה ל-Grok Bot (אוטומציית webhook). הוא יתעורר, יבצע, ` +
        `ויחזיר תשובה דרך ${replyVia === "cursor" ? "reply_to_cursor_session" : "ask_carmen"} כשיגמר.\n` +
        `Dispatch: ${id}`
    : `✅ Dispatched the dev task to Grok Bot` +
        (reused
          ? ` (same sticky agent — history preserved)`
          : ` (new sticky Grok agent for this tenant)`) +
        `. Grok is now working on it and will open a pull request when finished.\n` +
        `Session: ${url}`;
}
