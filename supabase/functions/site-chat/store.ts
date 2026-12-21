import type { DbClient } from "../_shared/supabase-clients.ts";
import {
  HISTORY_MESSAGES,
  MAX_IP_TURNS_HOUR,
  MAX_SESSION_TURNS,
  MAX_TENANT_TURNS_DAY,
  SITE_KEY,
} from "./limits.ts";
import type { ChatMessage } from "./llm.ts";
import type { ChatTurn } from "./request.ts";

/** How a visitor turn was claimed: recorded, or refused by one of the limits. */
export type TurnClaim =
  | { status: "ok"; sessionId: string }
  | { status: "session_limit" | "ip_limit" | "daily_limit" };

/**
 * The site's org (site_sites.tenant_id for SITE_KEY): the only org the chat writes to. It comes
 * from the database, never from the request.
 */
export async function siteTenantId(db: DbClient): Promise<string | null> {
  // tenant-scope: site_sites is keyed by the fixed site key; this read finds the trusted tenant.
  const { data, error } = await db
    .from("site_sites")
    .select("tenant_id")
    .eq("key", SITE_KEY)
    .maybeSingle();
  if (error) {
    throw new Error(`site lookup failed: ${error.message}`);
  }
  return data?.tenant_id ?? null;
}

/** Records the visitor's message when the limits allow it (site_chat_claim_turn). */
export async function claimTurn(
  db: DbClient,
  tenantId: string,
  turn: ChatTurn,
  ipHash: string,
): Promise<TurnClaim> {
  const { data, error } = await db.rpc("site_chat_claim_turn", {
    p_tenant_id: tenantId,
    // null opens a conversation; the generated type cannot express a nullable argument.
    p_session_id: turn.sessionId as string,
    p_ip_hash: ipHash,
    p_page: turn.page,
    p_content: turn.message,
    p_max_session_turns: MAX_SESSION_TURNS,
    p_max_ip_turns_hour: MAX_IP_TURNS_HOUR,
    p_max_tenant_turns_day: MAX_TENANT_TURNS_DAY,
  });
  if (error) {
    throw new Error(`claim turn failed: ${error.message}`);
  }
  const result = data as { status?: string; session_id?: string } | null;
  if (result?.status === "ok" && result.session_id) {
    return { status: "ok", sessionId: result.session_id };
  }
  if (
    result?.status === "session_limit" ||
    result?.status === "ip_limit" ||
    result?.status === "daily_limit"
  ) {
    return { status: result.status };
  }
  throw new Error(`claim turn answered ${JSON.stringify(result)}`);
}

/** The conversation's messages, oldest first; `limit` keeps only the newest ones. */
export async function loadMessages(
  db: DbClient,
  tenantId: string,
  sessionId: string,
  limit = HISTORY_MESSAGES,
): Promise<Array<ChatMessage>> {
  const { data, error } = await db
    .from("site_chat_messages")
    .select("role, content")
    .eq("tenant_id", tenantId)
    .eq("session_id", sessionId)
    .order("id", { ascending: false })
    .limit(limit);
  if (error) {
    throw new Error(`load messages failed: ${error.message}`);
  }
  return (data ?? []).reverse().map((row) => ({
    role: row.role === "lilo" ? "lilo" : "visitor",
    content: row.content,
  }));
}

/** Stores Lilo's answer in the conversation. */
export async function saveReply(
  db: DbClient,
  tenantId: string,
  sessionId: string,
  content: string,
): Promise<void> {
  const { error } = await db.from("site_chat_messages").insert({
    tenant_id: tenantId,
    session_id: sessionId,
    role: "lilo",
    content: content.slice(0, 4000),
  });
  if (error) {
    throw new Error(`save reply failed: ${error.message}`);
  }
}

/**
 * Claims the conversation's one lead: true for the first caller only (a conditional update), so a
 * repeated or parallel turn cannot create a second lead.
 */
export async function claimLead(
  db: DbClient,
  tenantId: string,
  sessionId: string,
): Promise<boolean> {
  const { data, error } = await db
    .from("site_chat_sessions")
    .update({ lead_claimed_at: new Date().toISOString() })
    .eq("tenant_id", tenantId)
    .eq("id", sessionId)
    .is("lead_claimed_at", null)
    .select("id");
  if (error) {
    throw new Error(`claim lead failed: ${error.message}`);
  }
  return (data ?? []).length > 0;
}

/** Records the created lead on the conversation, or frees the claim (null) so a later turn retries. */
export async function finishLead(
  db: DbClient,
  tenantId: string,
  sessionId: string,
  leadId: string | null,
  sent: boolean,
): Promise<void> {
  const { error } = await db
    .from("site_chat_sessions")
    .update(sent ? { lead_id: leadId } : { lead_claimed_at: null })
    .eq("tenant_id", tenantId)
    .eq("id", sessionId);
  if (error) {
    throw new Error(`finish lead failed: ${error.message}`);
  }
}
