/**
 * What carmen-project-reply reads: the request body, and the request row it answers with the
 * route's label (carmen_project_requests, service role only).
 */
import type { DbClient } from "../_shared/supabase-clients.ts";
import type { CarmenWaNotify } from "../_shared/carmen-session-identity.ts";

/** The longest answer kept; a longer one is cut with a note. */
const MAX_ANSWER_CHARS = 20_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The request a reply answers, as carmen_project_requests holds it. */
export type ProjectRequest = {
  id: string;
  tenant_id: string;
  conversation_id: string;
  reply_whatsapp: CarmenWaNotify | null;
  label: string;
};

/** The request id and answer, or null when either is missing or malformed. */
export async function readBody(
  req: Request,
): Promise<{ requestId: string; content: string } | null> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const { request_id: requestId, content } = raw as Record<string, unknown>;
  if (typeof requestId !== "string" || !UUID.test(requestId)) {
    return null;
  }
  if (typeof content !== "string" || !content.trim()) {
    return null;
  }
  const trimmed = content.trim();
  return {
    requestId,
    content:
      trimmed.length > MAX_ANSWER_CHARS
        ? `${trimmed.slice(0, MAX_ANSWER_CHARS)}… (התשובה קוצרה)`
        : trimmed,
  };
}

/** The request with its project's label, or null when no such request exists. */
export async function loadRequest(
  sb: DbClient,
  requestId: string,
): Promise<ProjectRequest | null> {
  const { data, error } = await sb
    .from("carmen_project_requests")
    .select(
      "id, tenant_id, conversation_id, reply_whatsapp, carmen_project_routes(label)",
    )
    .eq("id", requestId)
    .maybeSingle();
  if (error) {
    throw new Error(`project request lookup: ${error.message}`);
  }
  if (!data) {
    return null;
  }
  return {
    id: data.id,
    tenant_id: data.tenant_id,
    conversation_id: data.conversation_id,
    reply_whatsapp: whatsAppTargetOf(data.reply_whatsapp),
    label: data.carmen_project_routes?.label ?? "Claude",
  };
}

/** The stored WhatsApp origin, or null when the row has none or it is incomplete. */
function whatsAppTargetOf(value: unknown): CarmenWaNotify | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const row = value as Record<string, unknown>;
  /** The column's text, or null when it holds none. */
  function text(key: string): string | null {
    const value = row[key];
    return typeof value === "string" && value ? value : null;
  }
  const tenantId = text("tenant_id");
  const chatId = text("chat_id");
  if (!tenantId || !chatId || typeof row.is_group !== "boolean") {
    return null;
  }
  return {
    surface: "whatsapp",
    tenant_id: tenantId,
    automation_id: text("automation_id"),
    connection_user_id: text("connection_user_id"),
    chat_id: chatId,
    phone_number: text("phone_number"),
    is_group: row.is_group,
  };
}
