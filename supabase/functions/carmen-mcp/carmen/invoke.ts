import { z } from "npm:zod@3.25.76";
import {
  MAX_TEXT,
  SUPABASE_SERVICE_ROLE_KEY,
  SUPABASE_URL,
} from "../config.ts";
import type { HistoryItem } from "./history.ts";

const replySchema = z
  .object({
    success: z.unknown(),
    error: z.unknown(),
    output: z.unknown(),
    conversation_id: z.unknown(),
    tools_used: z.unknown(),
  })
  .catch({});
// Asks Carmen through run-ai-agent (service role) and returns her reply,
// the conversation id and the tools she used.

/** Read the assistant reply while preserving existing empty and error fallbacks. */
export async function invokeCarmen(opts: {
  message: string;
  tenantId: string;
  userId: string;
  context?: string;
  conversationId?: string | null;
  conversationHistory?: Array<HistoryItem>;
}): Promise<{
  output: string;
  conversation_id: string | null;
  tools_used: Array<string>;
}> {
  const body = opts.context?.trim()
    ? `${opts.message}\n\n[הקשר מ-Grok Bot]\n${opts.context.trim()}`
    : opts.message;
  const commandText =
    `[Grok Bot → Carmen]\n` +
    `You are replying to David's Grok Bot teammate (not WhatsApp). Be concise and actionable. ` +
    `Do NOT escalate back to Grok Bot for this request — you are already the handler.\n\n` +
    body.slice(0, MAX_TEXT);

  const res = await fetch(`${SUPABASE_URL}/functions/v1/run-ai-agent`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
    },
    body: JSON.stringify({
      tenant_id: opts.tenantId,
      user_id: opts.userId,
      command_text: commandText,
      surface: "grok_bot",
      conversation_id: opts.conversationId || undefined,
      conversation_history: opts.conversationHistory?.length
        ? opts.conversationHistory
        : undefined,
    }),
  });

  const raw = await res.text();
  if (!res.ok) {
    let detail = raw.slice(0, 500);
    try {
      detail = JSON.parse(raw)?.error || JSON.parse(raw)?.message || detail;
    } catch {
      /* keep */
    }
    throw new Error(`Carmen run-ai-agent ${res.status}: ${detail}`);
  }

  let data: z.infer<typeof replySchema>;
  try {
    data = replySchema.parse(JSON.parse(raw));
  } catch {
    throw new Error("Carmen returned non-JSON response");
  }

  if (!data?.success && data?.error) {
    throw new Error(String(data.error));
  }
  const output = String(data?.output ?? "").trim();
  if (!output) {
    throw new Error("Carmen returned an empty reply");
  }
  return {
    output,
    conversation_id: data?.conversation_id
      ? String(data.conversation_id)
      : null,
    tools_used: Array.isArray(data?.tools_used)
      ? data.tools_used.map(String)
      : [],
  };
}
