import type { Json } from "../_shared/database.types.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import type { ChatMessage } from "./llm.ts";
import { HISTORY_MESSAGES } from "./limits.ts";

/** An onboarding link as the chat needs it. Every field comes from the row, never the visitor. */
export interface OnboardingLink {
  id: string;
  tenantId: string;
  clientId: string | null;
  leadId: string | null;
  status: "open" | "done";
  expired: boolean;
  answers: Record<string, string>;
  known: Record<string, string>;
  questionSet: unknown;
  createdBy: string | null;
}

/** How a visitor message was claimed (onboarding_claim_turn). */
export type TurnClaim =
  | { status: "ok" | "done" | "turn_limit"; linkId: string; tenantId: string }
  | { status: "not_found" | "expired" };

/** The link whose token hashes to `tokenHash`, with its question set; null when there is none. */
export async function loadLink(
  db: DbClient,
  tokenHash: string,
): Promise<OnboardingLink | null> {
  // tenant-scope: the token hash identifies one link; its tenant_id is the trusted org from here on.
  const { data, error } = await db
    .from("onboarding_links")
    .select(
      "id, tenant_id, client_id, lead_id, status, expires_at, answers, known, created_by, onboarding_question_sets(config)",
    )
    .eq("token_hash", tokenHash)
    .maybeSingle();
  if (error) {
    throw new Error(`link lookup failed: ${error.message}`);
  }
  if (!data) {
    return null;
  }
  return {
    id: data.id,
    tenantId: data.tenant_id,
    clientId: data.client_id,
    leadId: data.lead_id,
    status: data.status === "done" ? "done" : "open",
    expired: new Date(data.expires_at).getTime() < Date.now(),
    answers: stringMap(data.answers),
    known: stringMap(data.known),
    questionSet: data.onboarding_question_sets?.config ?? null,
    createdBy: data.created_by,
  };
}

/** Records the visitor's message when the link is open and under the turn limit. */
export async function claimTurn(
  db: DbClient,
  tokenHash: string,
  content: string,
  maxTurns: number,
): Promise<TurnClaim> {
  const { data, error } = await db.rpc("onboarding_claim_turn", {
    p_token_hash: tokenHash,
    p_content: content,
    p_max_turns: maxTurns,
  });
  if (error) {
    throw new Error(`turn claim failed: ${error.message}`);
  }
  const result = (data ?? {}) as {
    status?: string;
    link_id?: string;
    tenant_id?: string;
  };
  if (
    (result.status === "ok" ||
      result.status === "done" ||
      result.status === "turn_limit") &&
    result.link_id &&
    result.tenant_id
  ) {
    return {
      status: result.status,
      linkId: result.link_id,
      tenantId: result.tenant_id,
    };
  }
  return { status: result.status === "expired" ? "expired" : "not_found" };
}

/** The conversation's last HISTORY_MESSAGES messages, oldest first. */
export async function loadMessages(
  db: DbClient,
  tenantId: string,
  linkId: string,
  limit = HISTORY_MESSAGES,
): Promise<Array<ChatMessage>> {
  const { data, error } = await db
    .from("onboarding_messages")
    .select("role, content")
    .eq("tenant_id", tenantId)
    .eq("link_id", linkId)
    .order("id", { ascending: false })
    .limit(limit);
  if (error) {
    throw new Error(`messages lookup failed: ${error.message}`);
  }
  return (data ?? []).reverse().map((m) => ({
    role: m.role === "visitor" ? "visitor" : "lilo",
    content: m.content,
  }));
}

/** Stores Lilo's message. */
export async function saveReply(
  db: DbClient,
  tenantId: string,
  linkId: string,
  content: string,
): Promise<void> {
  const { error } = await db.from("onboarding_messages").insert({
    tenant_id: tenantId,
    link_id: linkId,
    role: "lilo",
    content: content.slice(0, 6000),
  });
  if (error) {
    throw new Error(`reply insert failed: ${error.message}`);
  }
}

/** Stores the answers merged so far on the link. */
export async function saveAnswers(
  db: DbClient,
  tenantId: string,
  linkId: string,
  answers: Record<string, string>,
): Promise<void> {
  const { error } = await db
    .from("onboarding_links")
    .update({ answers: answers as Json })
    .eq("tenant_id", tenantId)
    .eq("id", linkId);
  if (error) {
    throw new Error(`answers update failed: ${error.message}`);
  }
}

/** The JSON object's string values only. */
function stringMap(value: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const [key, item] of Object.entries(value)) {
      if (typeof item === "string") {
        out[key] = item;
      }
    }
  }
  return out;
}
