/**
 * Hands a user's message to one of their Claude projects (aios#1624). The message is recorded
 * in carmen_project_requests (where the answer goes) and queued in claude_session_messages,
 * which the claude-session worker sends into the project coordinator's cloud session.
 */
import type { DbClient } from "../supabase-clients.ts";
import { followupStore } from "../agent-channel/claude-session-store.ts";
import {
  continuesSessions,
  deliverFollowup,
  fitsFollowup,
  UnconfirmedFollowupError,
} from "../agent-channel/claude-session.ts";
import type { CarmenWaNotify } from "../carmen-session-identity.ts";
import { PROJECT_ROUTE_COLUMNS, type ProjectRoute } from "./route.ts";
import { buildProjectPrompt, projectRefOf } from "./prompt.ts";
import type { ProjectFile } from "./files.ts";

/** How a hand-off ended: sent, not sent, or taken by the worker without a verdict. */
export type ProjectSendResult = {
  status: "sent" | "failed" | "unconfirmed";
  requestId: string | null;
  error?: string;
};

/** The project a message goes to, where it came from and who sent it. */
export type ProjectSend = {
  route: ProjectRoute;
  content: string;
  tenantId: string;
  userId: string;
  conversationId: string;
  callerName: string | null;
  /** The originating private chat, for a WhatsApp turn; null for the app. */
  replyWhatsapp: CarmenWaNotify | null;
  /** Files the user sent with the request. */
  files?: ReadonlyArray<ProjectFile>;
};

/** The active routes of this user in this org. */
export async function loadProjectRoutes(
  sb: DbClient,
  tenantId: string,
  userId: string,
): Promise<Array<ProjectRoute>> {
  const { data, error } = await sb
    .from("carmen_project_routes")
    .select(PROJECT_ROUTE_COLUMNS)
    .eq("tenant_id", tenantId)
    .eq("owner_user_id", userId)
    .eq("active", true)
    .order("created_at");
  if (error) {
    throw new Error(`project routes lookup: ${error.message}`);
  }
  return data ?? [];
}

/** Sends the message into the project's session and records where its answer goes. */
export async function sendToProject(
  sb: DbClient,
  send: ProjectSend,
  env: Record<string, string | undefined> = Deno.env.toObject(),
): Promise<ProjectSendResult> {
  if (!continuesSessions(env)) {
    return {
      status: "failed",
      requestId: null,
      error: "no claude-session worker in this environment",
    };
  }

  const requestId = await recordRequest(sb, send);
  const prompt = buildProjectPrompt({
    label: send.route.label,
    content: send.content,
    requestId,
    routeId: send.route.id,
    conversationId: send.conversationId,
    tenantId: send.tenantId,
    channel: send.replyWhatsapp ? "whatsapp" : "app",
    callerName: send.callerName,
    supabaseProjectRef: projectRefOf(env.SUPABASE_URL),
    files: send.files,
  });
  const result = await deliver(sb, send, prompt);

  await closeRequest(sb, send.tenantId, requestId, result);
  return { ...result, requestId };
}

/** Queues the prompt and waits for the worker's verdict. */
async function deliver(
  sb: DbClient,
  send: ProjectSend,
  prompt: string,
): Promise<Omit<ProjectSendResult, "requestId">> {
  if (!fitsFollowup(prompt)) {
    return { status: "failed", error: "the message is too long" };
  }
  const store = followupStore(
    sb,
    { tenantId: send.tenantId, conversationId: send.conversationId },
    send.route.cloud_session_id,
    "project",
  );
  try {
    const sent = await deliverFollowup({ store, prompt });
    return sent
      ? { status: "sent" }
      : { status: "failed", error: "the worker did not send it" };
  } catch (error) {
    if (error instanceof UnconfirmedFollowupError) {
      return { status: "unconfirmed", error: error.message };
    }
    throw error;
  }
}

/** Records the request before it is sent, so an answer can never arrive for an unknown one. */
async function recordRequest(sb: DbClient, send: ProjectSend): Promise<string> {
  const { data, error } = await sb
    .from("carmen_project_requests")
    .insert({
      tenant_id: send.tenantId,
      route_id: send.route.id,
      user_id: send.userId,
      conversation_id: send.conversationId,
      channel: send.replyWhatsapp ? "whatsapp" : "app",
      reply_whatsapp: send.replyWhatsapp
        ? whatsAppTargetRow(send.replyWhatsapp)
        : null,
    })
    .select("id")
    .single();
  if (error) {
    throw new Error(`record project request: ${error.message}`);
  }
  return data.id;
}

/** The WhatsApp origin as the request row stores it. */
function whatsAppTargetRow(target: CarmenWaNotify) {
  return {
    surface: target.surface,
    tenant_id: target.tenant_id,
    automation_id: target.automation_id,
    connection_user_id: target.connection_user_id,
    chat_id: target.chat_id,
    phone_number: target.phone_number,
    is_group: target.is_group,
  };
}

/** Writes the hand-off's verdict on the request; an unconfirmed one counts as sent. */
async function closeRequest(
  sb: DbClient,
  tenantId: string,
  requestId: string,
  result: Omit<ProjectSendResult, "requestId">,
): Promise<void> {
  const { error } = await sb
    .from("carmen_project_requests")
    .update({
      status: result.status === "failed" ? "failed" : "sent",
      error: result.error ?? null,
    })
    .eq("tenant_id", tenantId)
    .eq("id", requestId);
  if (error) {
    console.error(
      `[project-routes] request ${requestId} verdict not saved: ${error.message}`,
    );
  }
}
