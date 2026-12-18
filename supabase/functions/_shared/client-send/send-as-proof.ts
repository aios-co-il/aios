// What proves a send in a person's own name (owner_send): the
// claude_send_as_log row in send_ref ("claude_send_as:<id>"). Only the
// service role queues one (claude_send_as, rate-limited and logged), when the
// line's owner asked an agent for the send; claude-send-as marks it
// "sending" while it goes out. The row must be the sending tenant's, for this
// very chat, and going out now.
import type { DbClient } from "../supabase-clients.ts";
import { asUuidOrNull } from "../uuid.ts";
import type { ClientSendRefusal, ClientSendRequest } from "./types.ts";

type ProofDb = Pick<DbClient, "from">;

const REF_PREFIX = "claude_send_as:";

/** How long after it was queued a send-as log row still proves its send. */
export const OWNER_SEND_WINDOW_MS = 15 * 60 * 1000;

/** Why an owner_send is refused, or null when its log row proves it. */
export async function ownerSendRefusal(
  db: ProofDb,
  request: ClientSendRequest,
  now: () => number = Date.now,
): Promise<ClientSendRefusal | null> {
  const ref = request.sendRef ?? "";
  const logId = ref.startsWith(REF_PREFIX)
    ? asUuidOrNull(ref.slice(REF_PREFIX.length))
    : null;
  if (!logId) {
    return "proof_missing";
  }
  const { data, error } = await db
    .from("claude_send_as_log")
    .select("chat_id, created_at")
    .eq("id", logId)
    .eq("tenant_id", request.tenantId)
    .eq("status", "sending")
    .maybeSingle();
  if (error) {
    throw error;
  }
  if (!data) {
    return "proof_invalid";
  }
  const queuedAt = Date.parse(data.created_at ?? "");
  if (!Number.isFinite(queuedAt) || now() - queuedAt > OWNER_SEND_WINDOW_MS) {
    return "proof_invalid";
  }
  return data.chat_id === sendAsChatId(request.address)
    ? null
    : "subject_mismatch";
}

/** An address as claude_send_as_log stores it (public.claude_send_as_chat_id). */
export function sendAsChatId(address: string): string | null {
  const trimmed = address.trim().toLowerCase();
  if (trimmed.endsWith("@g.us")) {
    return trimmed;
  }
  const digits = address.replace(/\D/g, "");
  if (/^0\d{8,9}$/.test(digits)) {
    return `972${digits.slice(1)}`;
  }
  return digits || null;
}
