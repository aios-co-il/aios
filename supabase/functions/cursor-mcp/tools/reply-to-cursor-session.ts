import type { ToolArgs, ToolCtx } from "./contracts.ts";
import {
  executeDirectSessionReply,
  resolveDirectSessionForReply,
} from "../direct-session-reply.ts";

/** The reply_to_cursor_session tool's schema. */
export const replyToCursorSessionSchema = {
  name: "reply_to_cursor_session",
  description:
    "Post a message into the fixed or specific live Cursor Direct chat (bc-…). " +
    "Does NOT open a new Background Agent. " +
    "For Carmen Direct / connection tests: omit session_id to use the configured fixed session " +
    "(or call get_cursor_direct_session first). " +
    "For Grok webhooks: pass reply_to_bc_id as session_id. " +
    "Never use ask_cursor or request_dev_task for pings or replies into the live direct chat.",
  inputSchema: {
    type: "object",
    properties: {
      session_id: {
        type: "string",
        description:
          "Optional bc-… id. Omit to use the configured fixed Cursor Direct session.",
      },
      message: {
        type: "string",
        description: "What to say in that Cursor chat.",
      },
      context: {
        type: "string",
        description:
          "Optional extra notes (files, links, what you did). May include conversation_id.",
      },
      conversation_id: {
        type: "string",
        description:
          "AIOS Carmen conversation to deliver the finished answer into (Command Center thread). " +
          "Pass when dispatching from Carmen so Cursor reports back with Preview + PR links.",
      },
    },
    required: ["message"],
    additionalProperties: false,
  },
};

/** The reply_to_cursor_session tool. */
export async function replyToCursorSessionTool(
  args: ToolArgs,
  ctx: ToolCtx,
): Promise<string> {
  const message = String(args?.message ?? "").trim();
  if (!message) {
    throw new Error("reply_to_cursor_session requires a non-empty message.");
  }
  const context = String(args?.context ?? "").trim();
  const session = await resolveDirectSessionForReply(
    String(args?.session_id ?? args?.bc_id ?? ""),
    ctx.tenantId,
  );
  return await executeDirectSessionReply({
    session,
    message,
    context,
    originLabel: "[Carmen / Grok → Cursor Direct]",
    tenantId: ctx.tenantId,
    agentId: ctx.agentId,
    conversationIdHint: String(args?.conversation_id ?? "").trim() || undefined,
  });
}
