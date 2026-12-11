/**
 * A bound group's receipt (aios#1624): when a message reaches the project, the group sees at
 * once that it arrived, so nobody waits in silence for the project's answer. The message itself
 * gets 👀 and then ✅ (❌ when it did not reach the project), as on Lilo's private line. Where the
 * line cannot react, a text receipt stands in: only between 07:00 and 21:00 Israel time, and at
 * most once per group in each ten-minute window, so a burst of messages gets one receipt.
 */
import type { DbClient } from "../supabase-clients.ts";
import type { CarmenWaNotify } from "../carmen-session-identity.ts";
import type { ProjectRoute } from "./route.ts";
import { sendWhatsAppAnswer } from "./whatsapp.ts";
import {
  handOffEmoji,
  type InboundMessage,
  markSeen,
  settleReaction,
} from "./inbound.ts";

const ACK_PROVIDER = "carmen_project_group_ack";
const ACK_WINDOW_MS = 10 * 60_000;
const FIRST_HOUR = 7;
const LAST_HOUR = 21;

/** Whether `now` falls between 07:00 and 21:00 in Israel. */
export function isAckHour(now: Date): boolean {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Jerusalem",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(now),
  );
  return hour >= FIRST_HOUR && hour < LAST_HOUR;
}

/** The receipt, under the project's own header. */
export function groupAckText(
  route: Pick<ProjectRoute, "label" | "emoji">,
): string {
  const header = route.emoji
    ? `${route.emoji} *${route.label}*`
    : `*${route.label}*`;
  return `${header}\n👀 קיבלתי, בודק ואחזור כאן.`;
}

/** Sends the receipt when the hour allows it and the group has none in this window. */
export async function ackGroupMessage(
  sb: DbClient,
  route: Pick<ProjectRoute, "label" | "emoji">,
  target: CarmenWaNotify,
  now: Date = new Date(),
  send: typeof sendWhatsAppAnswer = sendWhatsAppAnswer,
): Promise<void> {
  if (!isAckHour(now)) {
    return;
  }
  const window = Math.floor(now.getTime() / ACK_WINDOW_MS);
  const { error } = await sb.from("processed_webhook_messages").insert({
    provider: ACK_PROVIDER,
    tenant_id: target.tenant_id,
    external_message_id: `${target.chat_id}:${window}`,
  });
  if (error?.code === "23505") {
    return;
  }
  if (error) {
    console.error(
      `[project-routes] group receipt claim failed for ${target.chat_id} (sending anyway):`,
      error.message,
    );
  }
  const sent = await send(sb, target, groupAckText(route));
  if (!sent) {
    console.error(
      `[project-routes] group receipt to ${target.chat_id} was not sent`,
    );
  }
}

/** Puts 👀 on the message, when the line gave it a handle. */
export function markGroupSeen(
  inbound: InboundMessage | null | undefined,
): void {
  if (inbound) {
    markSeen(inbound);
  }
}

/**
 * Replaces the message's 👀 with the hand-off's verdict. When the project has the message but
 * the line put no reaction on, sends the text receipt instead; when the message did not reach
 * the project, says so in the group.
 */
export async function settleGroupMessage(
  sb: DbClient,
  route: Pick<ProjectRoute, "label" | "emoji">,
  target: CarmenWaNotify,
  inbound: InboundMessage | null | undefined,
  status: string,
  ack: typeof ackGroupMessage = ackGroupMessage,
  send: typeof sendWhatsAppAnswer = sendWhatsAppAnswer,
): Promise<void> {
  const reacted = await settleReaction(inbound, handOffEmoji(status));
  if (status === "sent" && !reacted) {
    await ack(sb, route, target);
  }
  if (status === "failed" || status === "parked") {
    await send(
      sb,
      target,
      status === "parked"
        ? `⏳ ההודעה ל-${route.label} נשמרה ותישלח ברגע שהפרויקט יתחבר מחדש.`
        : `לא הצלחתי להעביר ל-${route.label} כרגע. נסו שוב בעוד רגע.`,
    );
  }
}
