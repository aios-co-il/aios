// app_chat_reply: the member's own Claude answers an AIOS app chat message that fired it. The
// request id and one-time reply key come in the fire's text; the database checks them against the
// caller's org and own connection and writes the answer into the request's own conversation
// (tenant_claude_app_reply). No argument can pick another conversation, member or org.
import { parseReplyArgs } from "./whatsapp-reply.ts";
import { type Ctx, restHeaders, SUPABASE_URL } from "./store.ts";

export const APP_CHAT_REPLY_TOOL = "app_chat_reply";

export const appChatReplyToolDef = {
  name: APP_CHAT_REPLY_TOOL,
  description:
    "Answer the AIOS app chat message that started this session. Pass the request_id and " +
    "reply_key from the message, and your answer as text. It reaches only the chat the message " +
    "came from.",
  inputSchema: {
    type: "object",
    properties: {
      request_id: {
        type: "string",
        description: "The request_id from the message.",
      },
      reply_key: {
        type: "string",
        description: "The reply_key from the message.",
      },
      text: { type: "string", description: "Your answer." },
    },
    required: ["request_id", "reply_key", "text"],
  },
};

/** Writes the answer into the request's chat when its key matches the caller's own request. */
export async function appChatReply(
  ctx: Ctx,
  args: Record<string, unknown>,
): Promise<unknown> {
  const parsed = parseReplyArgs(args);
  if ("error" in parsed) {
    return parsed;
  }
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/rpc/tenant_claude_app_reply`,
    {
      method: "POST",
      headers: restHeaders,
      body: JSON.stringify({
        p_tenant_id: ctx.tenantId,
        p_user_id: ctx.userId,
        p_request_id: parsed.requestId,
        p_reply_key: parsed.replyKey,
        p_text: parsed.text,
      }),
    },
  );
  if (!res.ok) {
    throw new Error(`app chat reply ${res.status}`);
  }
  const messageId = (await res.json()) as string | null;
  if (!messageId) {
    console.warn(
      `[claude-byo-mcp] app chat reply refused for request ${parsed.requestId}`,
    );
    return {
      error:
        "this request cannot be answered (wrong key, expired or answered 5 times)",
    };
  }
  return { ok: true, sent: true };
}
