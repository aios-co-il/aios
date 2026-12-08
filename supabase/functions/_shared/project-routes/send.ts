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
import { type ProjectRoute, SESSION_REFUSED } from "./route.ts";
import { buildProjectPrompt, projectRefOf } from "./prompt.ts";
import type { ProjectFile } from "./files.ts";
import { alertOwnerParked } from "./alert.ts";

/**
 * How a hand-off ended: sent, not sent, taken by the worker without a verdict, or parked
 * because the route's session was replaced (it is sent once the route moves to the new one).
 */
export type ProjectSendResult = {
  status: ProjectSendStatus;
  requestId: string | null;
  error?: string;
};

export type ProjectSendStatus = "sent" | "failed" | "unconfirmed" | "parked";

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
  const result = await deliverToLiveSession(sb, send, prompt);

  if (result.status === "failed" && result.error === SESSION_REFUSED) {
    return await park(sb, send, requestId, prompt);
  }
  await closeRequest(sb, send.tenantId, requestId, result);
  return { ...result, requestId };
}

/**
 * Sends into the route's session. When that session refuses the message, the route is read
 * again: a new coordinator may have taken it over since this turn loaded it, and then the
 * message is sent once more, into the new session.
 */
async function deliverToLiveSession(
  sb: DbClient,
  send: ProjectSend,
  prompt: string,
): Promise<Omit<ProjectSendResult, "requestId">> {
  const first = await deliver(sb, send, send.route.cloud_session_id, prompt);
  if (first.status !== "failed" || first.error !== SESSION_REFUSED) {
    return first;
  }
  const current = await currentSession(sb, send.route);
  if (!current || current === send.route.cloud_session_id) {
    return first;
  }
  console.log(
    `[project-routes] ${send.route.label}: session moved to ${current}; sending again`,
  );
  return await deliver(sb, send, current, prompt);
}

/** The session the route names now, or null when it cannot be read. */
async function currentSession(
  sb: DbClient,
  route: ProjectRoute,
): Promise<string | null> {
  const { data, error } = await sb
    .from("carmen_project_routes")
    .select("cloud_session_id")
    .eq("tenant_id", route.tenant_id)
    .eq("id", route.id)
    .maybeSingle();
  if (error) {
    console.error(
      `[project-routes] ${route.label}: route reread failed: ${error.message}`,
    );
    return null;
  }
  return data?.cloud_session_id ?? null;
}

/**
 * Keeps the refused message on the request, to be sent when the route moves to a live session,
 * and alerts the owner on WhatsApp the first time the route fails.
 */
async function park(
  sb: DbClient,
  send: ProjectSend,
  requestId: string,
  prompt: string,
): Promise<ProjectSendResult> {
  const { data: alert, error } = await sb.rpc("carmen_project_park_request", {
    p_tenant_id: send.tenantId,
    p_request_id: requestId,
    p_prompt: prompt,
    p_error: SESSION_REFUSED,
  });
  if (error) {
    console.error(
      `[project-routes] request ${requestId} not parked: ${error.message}`,
    );
    await closeRequest(sb, send.tenantId, requestId, {
      status: "failed",
      error: SESSION_REFUSED,
    });
    return { status: "failed", requestId, error: SESSION_REFUSED };
  }
  if (alert === true) {
    await alertOwnerParked(sb, send);
  }
  return { status: "parked", requestId, error: SESSION_REFUSED };
}

/** Queues the prompt for one session and waits for the worker's verdict. */
async function deliver(
  sb: DbClient,
  send: ProjectSend,
  sessionId: string,
  prompt: string,
): Promise<Omit<ProjectSendResult, "requestId">> {
  if (!fitsFollowup(prompt)) {
    return { status: "failed", error: "the message is too long" };
  }
  const store = followupStore(
    sb,
    { tenantId: send.tenantId, conversationId: send.conversationId },
    sessionId,
    "project",
  );
  try {
    const sent = await deliverFollowup({ store, prompt });
    return sent
      ? { status: "sent" }
      : { status: "failed", error: SESSION_REFUSED };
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
