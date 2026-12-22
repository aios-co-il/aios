/**
 * The Hebrew line staff receive for a chat finding. A group open to the team
 * (staff write there) is quoted (at most QUOTE_MAX characters). A direct
 * chat, or a group no team member writes in, is never quoted: the line
 * carries only the time and a link to the chat.
 */
import { clip } from "./clip.ts";
import { israelDayAndClock } from "./israel-time.ts";
import { onlyAcknowledgements, readMarkers } from "./markers.ts";
import type { Thread, Turn } from "./threads.ts";
import { openChatText, type WhatsAppTarget } from "./wa-link.ts";

const QUOTE_MAX = 200;
/** carmen_findings.summary_he holds at most this many characters. */
export const SUMMARY_MAX = 500;

type Marker = "request" | "complaint";

/** "<client>: הלקוח כתב … ועדיין לא קיבל מענה (N שעות עסקיות)". */
export function requestSummary(
  thread: Thread,
  waitingHours: number,
  link: string | null,
  whatsapp: WhatsAppTarget | null = null,
): string {
  const since = thread.pending[0]?.at;
  const where = place(thread, thread.pending, "request", since);
  return withLink(
    `${thread.clientName}: הלקוח כתב ${where} ועדיין לא קיבל מענה (${hoursText(waitingHours)})${unsureText(thread.pending)}`,
    openChatText(whatsapp, link),
  );
}

/** "<client>: נראה שהלקוח מתלונן …", for the client turns `turns`. */
export function complaintSummary(
  thread: Thread,
  turns: Array<Turn>,
  link: string | null,
  whatsapp: WhatsAppTarget | null = null,
): string {
  const where = place(
    thread,
    turns,
    "complaint",
    markedTurn(turns, "complaint")?.at,
  );
  return withLink(
    `${thread.clientName}: נראה שהלקוח מתלונן ${where}${unsureText(turns)}`,
    openChatText(whatsapp, link),
  );
}

/** The client message to quote (groups open to the team only), cut to QUOTE_MAX. */
export function quoteOf(
  thread: Thread,
  turns: Array<Turn>,
  marker: Marker,
): string | null {
  if (!thread.openToTeam) {
    return null;
  }
  const text = (markedTurn(turns, marker)?.text ?? "")
    .replace(/\s+/g, " ")
    .trim();
  return text ? clip(text, QUOTE_MAX) : null;
}

/** True when every turn came from an @lid sender wa_lid_map cannot resolve. */
export function isLowConfidence(turns: Array<Turn>): boolean {
  return turns.every((turn) => turn.unsure);
}

/** "בקבוצה <time>: "<quote>"" or "בהודעה פרטית <time>". */
function place(
  thread: Thread,
  turns: Array<Turn>,
  marker: Marker,
  at: Date | undefined,
): string {
  if (thread.kind !== "group") {
    return `בהודעה פרטית ${when(at)}`;
  }
  const quote = quoteOf(thread, turns, marker);
  return `בקבוצה ${when(at)}${quote ? `: "${quote}"` : ""}`;
}

/**
 * The latest turn with the marker. Without one (a model verdict found it),
 * the latest turn that says more than thanks, since the client may have
 * thanked after the line the model read; else the latest turn.
 */
function markedTurn(turns: Array<Turn>, marker: Marker): Turn | undefined {
  return (
    turns.findLast((turn) => readMarkers([turn.text])[marker]) ??
    turns.findLast((turn) => !onlyAcknowledgements([turn.text])) ??
    turns.at(-1)
  );
}

/** "ב-27.10 בשעה 21:14", or nothing without a time. */
function when(at: Date | undefined): string {
  return at ? israelDayAndClock(at) : "";
}

/** The line cut to SUMMARY_MAX before its links, so a long quote never cuts a link. */
function withLink(text: string, links: string): string {
  return clip(text, Math.max(SUMMARY_MAX - links.length, 0)) + links;
}

/** "שעה עסקית" / "N שעות עסקיות". */
function hoursText(hours: number): string {
  const whole = Math.floor(hours);
  return whole <= 1 ? "שעה עסקית" : `${whole} שעות עסקיות`;
}

/** A note when the writer may be staff on a number the system cannot read. */
function unsureText(turns: Array<Turn>): string {
  return isLowConfidence(turns) ? " (השולח לא זוהה בוודאות)" : "";
}
