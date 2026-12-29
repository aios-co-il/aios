/** The line Carmen tells the user once a hand-off to a project ended (hand-off.ts). */
import { SESSION_REFUSED, type ProjectRoute } from "./route.ts";
import type { ProjectSendStatus } from "./send.ts";
import { CHECKING_LINE, sentLine } from "./hand-off-line.ts";

/**
 * What Carmen says after the hand-off. On WhatsApp a sent message gets only "רגע, בודקת.": no
 * hand-off and no route; the app keeps the sent line, which it shows as "<label> עונה…".
 */
export function handOffReply(
  route: Pick<ProjectRoute, "label" | "emoji">,
  status: ProjectSendStatus,
  error?: string,
  onWhatsApp = false,
): string {
  const label = route.label;
  if (status === "parked") {
    return parkedReply(label);
  }
  if (status === "sent") {
    return onWhatsApp ? CHECKING_LINE : sentLine(label, route.emoji);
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
 * What Carmen says when the message waits to be sent again (project-reply-watchdog/parked.ts).
 * The worker refused it: the route's session was replaced, or the worker itself could not send
 * (its sign-in expired), so the reply names neither.
 */
export function parkedReply(label: string): string {
  return `הסוכן ${label} עדיין לא קיבל את ההודעה — ההעברה לפרויקט נכשלה. שמרתי אותה, ואנסה שוב בשעה הקרובה. אם לא אצליח, אכתוב כאן.`;
}
