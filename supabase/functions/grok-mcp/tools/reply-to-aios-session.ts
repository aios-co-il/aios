import type { ToolArgs, ToolCtx } from "./contracts.ts";

/** The reply_to_aios_session tool's schema. */
export const replyToAiosSessionSchema = {
  name: "reply_to_aios_session",
  description:
    "Deliver a finished answer into the AIOS Carmen conversation that dispatched this agent. " +
    "Writes directly to the Command Center thread. Do not call ask_carmen or ask_cursor to deliver the answer.",
  inputSchema: {
    type: "object",
    properties: {
      conversation_id: { type: "string" },
      session_id: { type: "string" },
      origin: { type: "string" },
      content: { type: "string" },
      idempotency_key: { type: "string" },
    },
    required: ["conversation_id", "content"],
  },
};

/** The reply_to_aios_session tool. */
export async function replyToAiosSessionTool(
  args: ToolArgs,
  ctx: ToolCtx,
): Promise<string> {
  const { ingestChannelReply } =
    await import("../../_shared/agent-channel/ingest.ts");
  const conversationId = String(args?.conversation_id ?? "").trim();
  const content = String(args?.content ?? "").trim();
  if (!conversationId || !content) {
    throw new Error("conversation_id and content are required");
  }
  const result = await ingestChannelReply({
    conversation_id: conversationId,
    session_id: args?.session_id ? String(args.session_id) : undefined,
    origin: (args?.origin || "grok") as any,
    content,
    idempotency_key: args?.idempotency_key
      ? String(args.idempotency_key)
      : undefined,
    tenant_id: ctx.tenantId || undefined,
  });
  return result.duplicate
    ? "Already delivered (idempotent). No duplicate message was created."
    : "Answer delivered to the AIOS Carmen conversation.";
}
