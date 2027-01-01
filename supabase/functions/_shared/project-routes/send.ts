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
import { clearSessionFailure, parkRequest } from "./refused.ts";
import { deliverToLiveSession } from "./deliver.ts";
import { closeRequest, recordRequest } from "./request-row.ts";
import { loadSharedMemory } from "../carmen/shared-memory.ts";

/**
 * How a hand-off ended: sent, not sent, taken by the worker without a verdict, or parked
 * because the route's session was replaced (it is sent once the route moves to the new one).
 */
export type ProjectSendResult = {
  status: ProjectSendStatus;
  requestId: string | null;
  error?: string;
  /** A parked message of a failure its chat was already told about. */
  alreadyTold?: boolean;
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
  /**
   * The group run's request this work comes from (claude_group_requests). The answer is checked
   * before the group sees it, and the project gets no private memory with the message.
   */
  groupRequestId?: string;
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

  const startedAt = new Date();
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
    sharedMemory: await ownerSharedMemory(sb, send),
    projectId: send.route.claude_project_id,
  });
  const result = await deliverToLiveSession(sb, send, prompt);

  const refused =
    result.status === "failed" && result.error === SESSION_REFUSED;
  if (refused && send.park !== false) {
    return await park(sb, send, requestId, prompt);
  }
  if (result.status === "sent") {
    await clearSessionFailure(sb, send.route, startedAt);
  }
  await closeRequest(sb, send.tenantId, requestId, result);
  return { ...result, requestId };
}

/**
 * The route owner's shared memory; null for anyone else, since it belongs to the owner alone,
 * and for a group's work, whose answer the whole group reads.
 * A failed read is logged and leaves the list empty.
 */
async function ownerSharedMemory(sb: DbClient, send: ProjectSend) {
  if (!isOwnersOwnRequest(send)) {
    return null;
  }
  return await loadSharedMemory(sb, send.tenantId, send.userId);
}

/**
 * True when the route's owner wrote the request. A group message runs as the owner, so there
 * only the author's role says whether the owner wrote it. Work that a group's run hands over is
 * never the owner's own: its answer goes back to the whole group.
 */
export function isOwnersOwnRequest(
  send: Pick<
    ProjectSend,
    "userId" | "route" | "groupSenderRole" | "groupRequestId"
  >,
): boolean {
  if (send.userId !== send.route.owner_user_id || send.groupRequestId) {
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
  const parked = await parkRequest(sb, send, requestId, prompt);
  if (parked.kept) {
    return {
      status: "parked",
      requestId,
      error: SESSION_REFUSED,
      alreadyTold: !parked.firstFailure,
    };
  }
  const failed = { status: "failed", error: SESSION_REFUSED } as const;
  await closeRequest(sb, send.tenantId, requestId, failed);
  return { ...failed, requestId };
}
