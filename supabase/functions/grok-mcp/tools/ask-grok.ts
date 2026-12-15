import type { ToolArgs, ToolCtx } from "./contracts.ts";
import { replyViaChannel } from "../webhook.ts";
import {
  logDispatch,
  recentDispatchContext,
  teachingBlock,
} from "../dispatch-context.ts";
import { fireGrokAgent } from "../fire.ts";

/** The ask_grok tool's schema. */
export const askGrokSchema = {
  name: "ask_grok",
  description:
    "Ask Grok Bot (David's Grok-powered Cloud Agent) to perform ANY task — research, analysis, writing, " +
    "planning, investigation — with full repo / GitHub / database access. " +
    "Asynchronous: returns an agent URL; Grok reports its work in the session and may open a PR.",
  inputSchema: {
    type: "object",
    properties: {
      request: {
        type: "string",
        description: "What you want Grok Bot to do, in plain language.",
      },
      context: {
        type: "string",
        description: "Optional extra context or constraints.",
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
    required: ["request"],
  },
};

/** The ask_grok tool. */
export async function askGrokTool(
  args: ToolArgs,
  ctx: ToolCtx,
): Promise<string> {
  const request = String(args?.request ?? "").trim();
  if (!request) {
    throw new Error("ask_grok requires a non-empty 'request'.");
  }
  const context = String(args?.context ?? "").trim();
  const replyVia = replyViaChannel(args?.reply_via);
  const sessionId = String(args?.session_id ?? "").trim();
  const recent = await recentDispatchContext(ctx.tenantId);
  const text =
    `[${replyVia === "cursor" ? "Cursor" : "Carmen"} → Grok Bot · REQUEST]\n` +
    `Requested by ${replyVia === "cursor" ? "Cursor Cloud Agent" : "Carmen (AIOS agent)"}, on behalf of David.\n\n` +
    `${request}\n` +
    (context ? `\nContext:\n${context}\n` : ``) +
    recent +
    teachingBlock(ctx.tenantId);
  const webhookContext = [context, recent].filter(Boolean).join("\n\n");
  const { url, id, reused, viaWebhook } = await fireGrokAgent(text, {
    name: `Carmen → Grok: ${request.slice(0, 50)}`,
    tenantId: ctx.tenantId,
    task: request,
    context: webhookContext,
    tool: "ask_grok",
    replyVia,
    sessionId,
  });
  await logDispatch({
    tenantId: ctx.tenantId,
    agentId: ctx.agentId,
    tool: "ask_grok",
    requestText: request,
    context,
    branch: "",
    sessionUrl: url,
    cursorAgentId: id,
  });
  return viaWebhook
    ? `✅ שלחתי את הבקשה ל-Grok Bot (אוטומציית webhook). הוא יתעורר, יעבוד על זה, ` +
        `ויחזיר תשובה דרך ${replyVia === "cursor" ? "reply_to_cursor_session" : "ask_carmen"} כשיגמר.\n` +
        `Dispatch: ${id}`
    : `✅ Sent your request to Grok Bot` +
        (reused
          ? ` (same sticky agent — history preserved)`
          : ` (new sticky Grok agent for this tenant)`) +
        `. A Grok session is now running on it.\n` +
        `Session: ${url}`;
}
