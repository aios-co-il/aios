/**
 * One delivery per answer (aios#1624): a project that resends the same answer to the same
 * request, as after a call that timed out while the answer still went out, gets no second copy
 * in the chat. The claim is a fingerprint of the request and the answer's text in
 * processed_webhook_messages; a failed answer gives its claim back so a retry can send it.
 */
import type { DbClient } from "../_shared/supabase-clients.ts";

const PROVIDER = "carmen_project_reply";

/** The claim's key: the request and a digest of the answer. */
async function replyKey(requestId: string, content: string): Promise<string> {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(content.trim()),
  );
  const digest = Array.from(new Uint8Array(bytes).slice(0, 12), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  return `${requestId}:${digest}`;
}

/**
 * Claims this answer for this request; false when the same answer was already sent. A claim
 * that fails for another reason is logged and the answer still goes out.
 */
export async function claimReply(
  sb: DbClient,
  request: { id: string; tenant_id: string },
  content: string,
): Promise<boolean> {
  const { error } = await sb.from("processed_webhook_messages").insert({
    provider: PROVIDER,
    tenant_id: request.tenant_id,
    external_message_id: await replyKey(request.id, content),
  });
  if (error?.code === "23505") {
    return false;
  }
  if (error) {
    console.error(
      `[carmen-project-reply] reply claim failed for ${request.id} (sending anyway):`,
      error.message,
    );
  }
  return true;
}

/** Gives the claim back after the answer failed, so the project can send it again. */
export async function releaseReply(
  sb: DbClient,
  request: { id: string },
  content: string,
): Promise<void> {
  const { error } = await sb
    .from("processed_webhook_messages")
    .delete()
    .eq("provider", PROVIDER)
    .eq("external_message_id", await replyKey(request.id, content));
  if (error) {
    console.error(
      `[carmen-project-reply] reply claim release failed for ${request.id}:`,
      error.message,
    );
  }
}
