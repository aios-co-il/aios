/**
 * Hands a user's message to one of their Claude projects (aios#1624). The message is recorded
 * in carmen_project_requests (where the answer goes) and queued in claude_session_messages,
 * which the claude-session worker sends into the project coordinator's cloud session.
 */
import type { DbClient } from "../supabase-clients.ts";
import { continuesSessions } from "../agent-channel/claude-session.ts";
import type { CarmenWaNotify } from "../carmen-session-identity.ts";
import { type ProjectRoute, SESSION_REFUSED } from "./route.ts";
import { buildProjectPrompt, projectRefOf } from "./prompt.ts";
import type { ProjectFile } from "./files.ts";
import type { GroupSenderRole } from "./group-sender.ts";
import { parkRequest } from "./refused.ts";
import { deliverToLiveSession } from "./deliver.ts";
import { dailyItems } from "../carmen/daily-memory.ts";
import { loadSharedMemory } from "../carmen/shared-memory.ts";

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
  /** Set for a group message: who its author is to the project (group-sender.ts). */
  groupSenderRole?: GroupSenderRole;
  /** The originating private chat, for a WhatsApp turn; null for the app. */
  replyWhatsapp: CarmenWaNotify | null;
  /** The user sent a voice note; the answer is still text unless they ask to hear it. */
  voiceNote?: boolean;
  /** Files the user sent with the request. */
  files?: ReadonlyArray<ProjectFile>;
  /**
   * Keep a message the route's replaced session refused, to send it later. Off when Carmen
   * answers it instead (the default route, aios#1736), so it is never answered twice.
   */
  park?: boolean;
  /** A private WhatsApp message the reply watchdog may resend (project-reply-watchdog). */
  watch?: { integrationId: string };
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
    groupSenderRole: send.groupSenderRole,
    supabaseProjectRef: projectRefOf(env.SUPABASE_URL),
    files: send.files,
    voiceNote: send.voiceNote === true && send.replyWhatsapp !== null,
    dailyPicture: await ownerDailyPicture(sb, send),
  });
  const result = await deliverToLiveSession(sb, send, prompt);

  const refused =
    result.status === "failed" && result.error === SESSION_REFUSED;
  if (refused && send.park !== false) {
    return await park(sb, send, requestId, prompt);
  }
  await closeRequest(sb, send.tenantId, requestId, result);
  return { ...result, requestId };
}

/**
 * The route owner's daily picture (aios#1752); nothing for anyone else, since the shared
 * memory belongs to the owner alone. A failed read leaves the prompt without it.
 */
async function ownerDailyPicture(sb: DbClient, send: ProjectSend) {
  if (!isOwnersOwnRequest(send)) {
    return [];
  }
  return dailyItems(await loadSharedMemory(sb, send.tenantId, send.userId));
}

/**
 * True when the route's owner wrote the request. A group message runs as the owner, so there
 * only the author's role says whether the owner wrote it.
 */
export function isOwnersOwnRequest(
  send: Pick<ProjectSend, "userId" | "route" | "groupSenderRole">,
): boolean {
  if (send.userId !== send.route.owner_user_id) {
    return false;
  }
  return send.groupSenderRole === undefined || send.groupSenderRole === "owner";
}

/** Parks the refused message; when it cannot be parked, the request fails as before. */
async function park(
  sb: DbClient,
  send: ProjectSend,
  requestId: string,
  prompt: string,
): Promise<ProjectSendResult> {
  if (await parkRequest(sb, send, requestId, prompt)) {
    return { status: "parked", requestId, error: SESSION_REFUSED };
  }
  const failed = { status: "failed", error: SESSION_REFUSED } as const;
  await closeRequest(sb, send.tenantId, requestId, failed);
  return { ...failed, requestId };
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
        ? whatsAppTargetRow(send.replyWhatsapp, send.voiceNote === true)
        : null,
      watch: send.watch
        ? { text: send.content, integration_id: send.watch.integrationId }
        : null,
    })
    .select("id")
    .single();
  if (error) {
    throw new Error(`record project request: ${error.message}`);
  }
  return data.id;
}

/** The WhatsApp origin as the request row stores it; voice_note marks a spoken request. */
function whatsAppTargetRow(target: CarmenWaNotify, voiceNote: boolean) {
  return {
    surface: target.surface,
    tenant_id: target.tenant_id,
    automation_id: target.automation_id,
    connection_user_id: target.connection_user_id,
    chat_id: target.chat_id,
    phone_number: target.phone_number,
    is_group: target.is_group,
    ...(voiceNote ? { voice_note: true } : {}),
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
