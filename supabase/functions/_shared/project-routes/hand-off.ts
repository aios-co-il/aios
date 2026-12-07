/**
 * One hand-off to a Claude project, as both the trigger words and Carmen's contact_project tool
 * do it (aios#1624): pick the conversation the answer goes to, send, and say what happened.
 */
import type { DbClient } from "../supabase-clients.ts";
import type { CarmenWaNotify } from "../carmen-session-identity.ts";
import type { ProjectRoute } from "./route.ts";
import { sendToProject } from "./send.ts";
import { whatsAppProjectConversation } from "./conversation.ts";
import type { ProjectFile } from "./files.ts";

/**
 * Sends the message and returns the line Carmen tells the user. A failure on the way (a write
 * refused, the queue unreachable) is logged and told to the user, never thrown into her turn.
 */
export async function handOffToProject(
  sb: DbClient,
  args: HandOff,
): Promise<string> {
  try {
    return await handOff(sb, args);
  } catch (error) {
    console.error(
      `[project-routes] hand-off to ${args.route.label} failed:`,
      error instanceof Error ? error.message : String(error),
    );
    return handOffReply(args.route.label, "failed");
  }
}

/** One hand-off to a project: who, what, and where the answer goes. */
type HandOff = {
  route: ProjectRoute;
  content: string;
  tenantId: string;
  userId: string;
  agentId: string | null;
  callerName: string | null;
  /** The app chat the turn runs in; null on WhatsApp. */
  appConversationId: string | null;
  /** The originating private chat on WhatsApp; null in the app. */
  replyWhatsapp: CarmenWaNotify | null;
  /** Files the user sent with the request. */
  files?: ReadonlyArray<ProjectFile>;
};

/** Picks the answer's conversation, sends, and says how it went. */
async function handOff(sb: DbClient, args: HandOff): Promise<string> {
  const conversationId =
    args.appConversationId ??
    (await whatsAppProjectConversation(sb, {
      tenantId: args.tenantId,
      userId: args.userId,
      agentId: args.agentId,
      route: args.route,
      content: args.content,
    }));
  const result = await sendToProject(sb, {
    route: args.route,
    content: args.content,
    tenantId: args.tenantId,
    userId: args.userId,
    conversationId,
    callerName: args.callerName,
    replyWhatsapp: args.replyWhatsapp,
    files: args.files,
  });

  console.log(
    `[project-routes] ${args.route.label} request ${result.requestId ?? "-"}: ${result.status}${result.error ? ` (${result.error})` : ""}`,
  );
  return handOffReply(args.route.label, result.status);
}

/** What Carmen says after the hand-off. */
export function handOffReply(
  label: string,
  status: "sent" | "failed" | "unconfirmed",
): string {
  if (status === "sent") {
    return `העברתי ל-${label} ✅ התשובה תגיע לכאן.`;
  }
  if (status === "unconfirmed") {
    return `שלחתי ל-${label}, אבל לא קיבלתי אישור שזה הגיע. אם לא תגיע תשובה, שלחו שוב.`;
  }
  return `לא הצלחתי להעביר ל-${label} כרגע. נסו שוב בעוד רגע.`;
}
