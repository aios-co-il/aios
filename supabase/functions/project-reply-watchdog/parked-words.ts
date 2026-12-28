/** What a late message says to the project, and what its chat is told when it was dropped. */
import type { DbClient } from "../_shared/supabase-clients.ts";
import type { CarmenWaNotify } from "../_shared/carmen-session-identity.ts";
import { insertMessage } from "../_shared/agent-channel/store.ts";
import type { ProjectRoute } from "../_shared/project-routes/route.ts";
import { sendWhatsAppAnswer } from "../_shared/project-routes/whatsapp.ts";
import { zonedClock } from "../_shared/time/zoned-clock.ts";
import type { ParkedRequest } from "./parked-queue.ts";
import { excerptOf } from "./takeover.ts";

/** The clock time in Israel, as HH:MM. */
function clockOf(at: string): string {
  const { hour, minute } = zonedClock(new Date(at));
  return `${hour}:${String(minute).padStart(2, "0")}`;
}

/**
 * The parked prompt behind a line that says it is late. The user may have written it again
 * meanwhile, and the project holds that conversation, so it can tell.
 */
export function delayedPrompt(
  prompt: string,
  createdAt: string,
  now: number,
): string {
  const minutes = Math.max(
    1,
    Math.round((now - Date.parse(createdAt)) / 60_000),
  );
  return [
    `[AIOS: a delayed message. The user sent it at ${clockOf(createdAt)} Israel time, ${minutes} minutes ago, while this project could not be reached.`,
    "If the user already asked for this again, or it was already handled, do not act on it a second time; just say so.]",
    "",
    prompt,
  ].join("\n");
}

/** The user's own words in a parked prompt: what comes before its AIOS sections (prompt.ts). */
function wordsOf(prompt: string): string {
  return prompt.split(/\n\n(?:--- |Files the user sent)/, 1)[0];
}

/** The line a chat gets when its message was dropped. */
export function droppedLine(
  route: Pick<ProjectRoute, "label">,
  request: Pick<ParkedRequest, "created_at" | "parked_prompt">,
): string {
  return [
    `ההודעה ל-${route.label} מ-${clockOf(request.created_at)} לא הגיעה, ואני כבר לא מנסה. אם היא עדיין רלוונטית, כדאי לשלוח שוב.`,
    quoteOf(request),
  ].join("\n");
}

/** The line a chat gets when nobody can say whether its message got through. */
export function unconfirmedLine(
  route: Pick<ProjectRoute, "label">,
  request: Pick<ParkedRequest, "created_at" | "parked_prompt">,
): string {
  return [
    `שלחתי שוב ל-${route.label} את ההודעה מ-${clockOf(request.created_at)}, אבל לא קיבלתי אישור שהיא הגיעה. אם לא תגיע תשובה, כדאי לשלוח שוב.`,
    quoteOf(request),
  ].join("\n");
}

/** The start of the user's message, quoted. */
function quoteOf(request: Pick<ParkedRequest, "parked_prompt">): string {
  return `ההודעה: "${excerptOf(wordsOf(request.parked_prompt ?? ""))}"`;
}

/** Writes a line where the message came from: its WhatsApp chat, or the app's conversation. */
export async function tellChat(
  sb: DbClient,
  request: ParkedRequest,
  route: ProjectRoute,
  text: string,
): Promise<void> {
  const target = request.reply_whatsapp as CarmenWaNotify | null;
  if (target) {
    if (!(await sendWhatsAppAnswer(sb, target, text))) {
      throw new Error("the chat was not told that its message was dropped");
    }
    return;
  }
  await insertMessage(sb, {
    tenant_id: request.tenant_id,
    conversation_id: request.conversation_id,
    role: "assistant",
    speaker: "claude",
    channel: "claude",
    content: text,
    metadata: {
      project_label: route.label,
      project_emoji: route.emoji,
      project_request_id: request.id,
    },
  });
}
