// whatsapp_reply: the org's own Claude answers a WhatsApp message that fired it (AIOS × Claude
// stage 1). The request id and one-time reply key come in the fire's text; the database checks
// them against the caller's org and own connection (tenant_claude_request_reply) and names the only
// line and chat the answer may reach. No argument can pick another chat, line, member or org.
import {
  postManusWaSend,
  senderAccepted,
} from "../_shared/whatsapp/manus-send.ts";
import { keepEveryFile } from "../_shared/project-routes/files-to-send.ts";
import { projectFileStore } from "../_shared/project-routes/files.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { FILES_PARAMETER } from "./file-tools.ts";
import { sendFiles } from "./send-files.ts";
import { type ReplyTarget, speakAnswer } from "./voice-answer.ts";
import { type Ctx, restHeaders, SUPABASE_URL } from "./store.ts";

export const WHATSAPP_REPLY_TOOL = "whatsapp_reply";

const MAX_REPLY_CHARS = 4000;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const whatsappReplyToolDef = {
  name: WHATSAPP_REPLY_TOOL,
  description:
    "Answer the WhatsApp message that started this session. Pass the request_id and reply_key " +
    "from the message, your answer as text, and in files any pictures or files to send with it. " +
    "It reaches only the chat the message came from. " +
    "When the question was a voice note, AIOS also speaks your answer: write it to be heard.",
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
      text: {
        type: "string",
        description: `Your answer, up to ${MAX_REPLY_CHARS} characters.`,
      },
      files: FILES_PARAMETER,
    },
    required: ["request_id", "reply_key", "text"],
  },
};

type ReplyArgs = { requestId: string; replyKey: string; text: string };

/** The reply's arguments, or the reason they are refused. */
export function parseReplyArgs(
  args: Record<string, unknown>,
): ReplyArgs | { error: string } {
  const requestId =
    typeof args.request_id === "string" ? args.request_id.trim() : "";
  const replyKey =
    typeof args.reply_key === "string" ? args.reply_key.trim() : "";
  const text = typeof args.text === "string" ? args.text.trim() : "";
  if (!UUID_RE.test(requestId) || !/^[0-9a-f]{36}$/.test(replyKey)) {
    return { error: "request_id or reply_key is not valid" };
  }
  if (!text) {
    return { error: "text is empty" };
  }
  return { requestId, replyKey, text: text.slice(0, MAX_REPLY_CHARS) };
}

/** Answers the request's own chat when its key matches and it woke the caller's own Claude. */
export async function whatsappReply(
  ctx: Ctx,
  args: Record<string, unknown>,
): Promise<unknown> {
  const parsed = parseReplyArgs(args);
  if ("error" in parsed) {
    return parsed;
  }
  // Before the request's answer is counted: a refused file leaves the reply to be tried again.
  const kept = await keepEveryFile(
    () => projectFileStore(serviceClient()),
    ctx.tenantId,
    args.files,
  );
  if ("error" in kept) {
    return kept;
  }
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/rpc/tenant_claude_request_reply`,
    {
      method: "POST",
      headers: restHeaders,
      body: JSON.stringify({
        p_tenant_id: ctx.tenantId,
        p_user_id: ctx.userId,
        p_request_id: parsed.requestId,
        p_reply_key: parsed.replyKey,
      }),
    },
  );
  if (!res.ok) {
    throw new Error(`whatsapp reply lookup ${res.status}`);
  }
  const rows = (await res.json()) as Array<ReplyTarget>;
  const target = rows[0];
  if (!target) {
    console.warn(
      `[claude-byo-mcp] whatsapp reply refused for request ${parsed.requestId}`,
    );
    return {
      error:
        "this request cannot be answered (wrong key, expired or answered 5 times)",
    };
  }

  // To the org's own staff phone that wrote, on the line it wrote to.
  const outcome = await postManusWaSend("staff_alert", {
    integrationId: target.integration_id,
    tenantId: ctx.tenantId,
    phoneNumber: target.chat_phone,
    // The sender refuses a service-role send without the member it acts for.
    senderUserId: ctx.userId,
    message: parsed.text,
  });
  if (!senderAccepted(outcome)) {
    console.error(
      `[claude-byo-mcp] whatsapp reply send failed: ${outcome.httpStatus ?? "-"} ${outcome.error ?? ""}`,
    );
    return { error: "the WhatsApp send failed" };
  }
  const spoken = await speakAnswer(ctx, parsed.requestId, target, parsed.text);
  const answer = {
    ok: true,
    sent: true,
    ...(spoken ? { voice_note: true } : {}),
  };
  return kept.files.length
    ? { ...answer, ...(await sendFiles(ctx, target, kept.files)) }
    : answer;
}
