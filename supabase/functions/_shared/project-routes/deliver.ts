/**
 * Delivers a project prompt into the route's coordinator session through the claude-session
 * worker's queue, and once more into the route's new session when a coordinator took it over
 * meanwhile (aios#1624).
 */
import type { DbClient } from "../supabase-clients.ts";
import { followupStore } from "../agent-channel/claude-session-store.ts";
import {
  deliverFollowup,
  fitsFollowup,
  UnconfirmedFollowupError,
} from "../agent-channel/claude-session.ts";
import { SESSION_REFUSED } from "./route.ts";
import { currentSession } from "./refused.ts";
import type { ProjectSend, ProjectSendResult } from "./send.ts";

/**
 * Sends into the route's session. When that session refuses the message, the route is read
 * again: a new coordinator may have taken it over since this turn loaded it, and then the
 * message is sent once more, into the new session.
 */
export async function deliverToLiveSession(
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
