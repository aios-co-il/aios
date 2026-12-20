/**
 * What carmen-project-reply reads: the request body, and the request row it answers with the
 * route's label (carmen_project_requests, service role only).
 */
import type { DbClient } from "../_shared/supabase-clients.ts";
import type { CarmenWaNotify } from "../_shared/carmen-session-identity.ts";

/** The longest answer kept; a longer one is cut with a note. */
const MAX_ANSWER_CHARS = 40_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** The most files one answer carries, as claude_project_reply allows. */
const MAX_FILES = 4;

/** The request a reply answers, as carmen_project_requests holds it. */
export type ProjectRequest = {
  id: string;
  tenant_id: string;
  conversation_id: string;
  /** The project's route. */
  route_id: string;
  /** The chat to answer; voice_note when the user asked by voice note (send.ts). */
  reply_whatsapp: (CarmenWaNotify & { voice_note?: boolean }) | null;
  label: string;
  /** The route's symbol; null shows the default. */
  emoji: string | null;
  /** The route's voice for spoken answers; null speaks the default. */
  voice: string | null;
  /** chat answers a person; meeting_summary saves a summary (aios#1769). */
  kind: string;
  /** The meeting summary job of a meeting_summary request. */
  summary_job: unknown;
};

/** What a reply carries: the request it answers, the answer and links to its files. */
export type ReplyBody = {
  requestId: string;
  content: string;
  files: Array<string>;
  /** Whether the project asked for the answer spoken (true) or written (false); null when unsaid. */
  voice: boolean | null;
};

/** The request id, answer and file links, or null when the body is missing or malformed. */
export async function readBody(req: Request): Promise<ReplyBody | null> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const {
    request_id: requestId,
    content,
    files,
    voice,
  } = raw as Record<string, unknown>;
  if (typeof requestId !== "string" || !UUID.test(requestId)) {
    return null;
  }
  if (typeof content !== "string" || !content.trim()) {
    return null;
  }
  const links = fileLinksOf(files);
  if (!links) {
    return null;
  }
  const trimmed = content.trim();
  return {
    requestId,
    content:
      trimmed.length > MAX_ANSWER_CHARS
        ? `${trimmed.slice(0, MAX_ANSWER_CHARS)}… (התשובה קוצרה)`
        : trimmed,
    files: links,
    voice: typeof voice === "boolean" ? voice : null,
  };
}

/** The file links, none when absent, or null when they are not up to 4 https links. */
function fileLinksOf(value: unknown): Array<string> | null {
  if (value == null) {
    return [];
  }
  if (!Array.isArray(value) || value.length > MAX_FILES) {
    return null;
  }
  const links = value.filter(
    (link): link is string =>
      typeof link === "string" && /^https:\/\/\S+$/.test(link),
  );
  return links.length === value.length ? links : null;
}

/** The request with its project's label, or null when no such request exists. */
export async function loadRequest(
  sb: DbClient,
  requestId: string,
): Promise<ProjectRequest | null> {
  const { data, error } = await sb
    .from("carmen_project_requests")
    .select(
      "id, tenant_id, conversation_id, route_id, reply_whatsapp, kind, summary_job, carmen_project_routes(label, emoji, voice)",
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
    route_id: data.route_id,
    reply_whatsapp: whatsAppTargetOf(data.reply_whatsapp),
    label: data.carmen_project_routes?.label ?? "Claude",
    emoji: data.carmen_project_routes?.emoji ?? null,
    voice: data.carmen_project_routes?.voice ?? null,
    kind: data.kind,
    summary_job: data.summary_job,
  };
}

/** The stored WhatsApp origin, or null when the row has none or it is incomplete. */
function whatsAppTargetOf(value: unknown): ProjectRequest["reply_whatsapp"] {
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
    ...(row.voice_note === true ? { voice_note: true } : {}),
  };
}
