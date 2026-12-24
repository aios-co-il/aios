/**
 * One hand-off to a Claude project, as the trigger words, a bound group and Carmen's
 * contact_project tool all do it (aios#1624): pick the conversation the answer goes to, send, and say what happened.
 */
import type { DbClient } from "../supabase-clients.ts";
import type { CarmenWaNotify } from "../carmen-session-identity.ts";
import { type ProjectRoute, SESSION_REFUSED } from "./route.ts";
import {
  type ProjectSend,
  type ProjectSendStatus,
  sendToProject,
} from "./send.ts";
import { whatsAppProjectConversation } from "./conversation.ts";
import type { ProjectFile } from "./files.ts";
import type { GroupSenderRole } from "./group-sender.ts";
import { sentLine } from "./hand-off-line.ts";

/** How a hand-off ended, and the line Carmen tells the user. */
export type HandOffOutcome = {
  status: ProjectSendStatus;
  reply: string;
};

/** Sends the message and returns the line Carmen tells the user. */
export async function handOffToProject(
  sb: DbClient,
  args: HandOff,
): Promise<string> {
  return (await handOffOutcome(sb, args)).reply;
}

/**
 * Sends the message and says how it ended. A failure on the way (a write refused, the queue
 * unreachable) is logged and told to the user, never thrown into her turn.
 */
export async function handOffOutcome(
  sb: DbClient,
  args: HandOff,
): Promise<HandOffOutcome> {
  try {
    return await handOff(sb, args);
  } catch (error) {
    console.error(
      `[project-routes] hand-off to ${args.route.label} failed:`,
      error instanceof Error ? error.message : String(error),
    );
    return {
      status: "failed",
      reply: handOffReply(args.route, "failed"),
    };
  }
}

/**
 * True when a message only the default route took (focus.ts) did not reach it: Carmen then
 * answers it herself, as before there was a default (aios#1736). Logs the fallback.
 */
export function carmenTakesOver(
  target: { route: Pick<ProjectRoute, "label">; byDefault?: boolean },
  outcome: HandOffOutcome,
): boolean {
  if (!target.byDefault || outcome.status !== "failed") {
    return false;
  }
  console.warn(
    `[project-routes] default ${target.route.label} did not take the message; Carmen answers`,
  );
  return true;
}

/** One hand-off to a project: who, what, and where the answer goes. */
type HandOff = {
  route: ProjectRoute;
  content: string;
  tenantId: string;
  userId: string;
  agentId: string | null;
  callerName: string | null;
  /** Set for a group message: who its author is to the project (group-sender.ts). */
  groupSenderRole?: GroupSenderRole;
  /** The app chat the turn runs in; null on WhatsApp. */
  appConversationId: string | null;
  /** The originating WhatsApp chat, private or group; null in the app. */
  replyWhatsapp: CarmenWaNotify | null;
  /** The user sent a voice note; the answer is still text unless they ask to hear it. */
  voiceNote?: boolean;
  /** Files the user sent with the request. */
  files?: ReadonlyArray<ProjectFile>;
  /** Keep a refused message to send later (send.ts); off when Carmen answers it instead. */
  park?: boolean;
  /** A private WhatsApp message the reply watchdog may resend (send.ts). */
  watch?: ProjectSend["watch"];
};

/** Picks the answer's conversation, sends, and says how it went. */
async function handOff(sb: DbClient, args: HandOff): Promise<HandOffOutcome> {
  const conversationId =
    args.appConversationId ??
    (await whatsAppProjectConversation(sb, {
      tenantId: args.tenantId,
      userId: args.userId,
      agentId: args.agentId,
      route: args.route,
      content: args.content,
      chat: args.replyWhatsapp,
    }));
  const result = await sendToProject(sb, {
    route: args.route,
    content: args.content,
    tenantId: args.tenantId,
    userId: args.userId,
    conversationId,
    callerName: args.callerName,
    groupSenderRole: args.groupSenderRole,
    replyWhatsapp: args.replyWhatsapp,
    voiceNote: args.voiceNote,
    files: args.files,
    park: args.park,
    watch: args.watch,
  });

  console.log(
    `[project-routes] ${args.route.label} request ${result.requestId ?? "-"}: ${result.status}${result.error ? ` (${result.error})` : ""}`,
  );
  return {
    status: result.status,
    reply: handOffReply(args.route, result.status, result.error),
  };
}

/** What Carmen says after the hand-off. */
export function handOffReply(
  route: Pick<ProjectRoute, "label" | "emoji">,
  status: ProjectSendStatus,
  error?: string,
): string {
  const label = route.label;
  if (status === "parked") {
    return parkedReply(label);
  }
  if (status === "sent") {
    return sentLine(label, route.emoji);
  }
  if (status === "unconfirmed") {
    return `שלחתי ל-${label}, אבל לא קיבלתי אישור שזה הגיע. אם לא תגיע תשובה, שלחו שוב.`;
  }
  if (error === SESSION_REFUSED) {
    // A retry now meets the same refusal: a replaced session or a signed-out worker.
    return `הסוכן ${label} לא זמין כרגע ❌: ההעברה לפרויקט נכשלה ולא נשמרה. נסו שוב מאוחר יותר.`;
  }
  return `לא הצלחתי להעביר ל-${label} כרגע. נסו שוב בעוד רגע.`;
}

/**
 * What Carmen says when the message waits to be sent again. The worker refused it: the route's
 * session was replaced, or the worker itself could not send (its sign-in expired), so the reply
 * names neither.
 */
export function parkedReply(label: string): string {
  return `הסוכן ${label} עדיין לא קיבל את ההודעה — ההעברה לפרויקט נכשלה. שמרתי אותה, והיא תישלח ברגע שהחיבור לפרויקט יחזור.`;
}
