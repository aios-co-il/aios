/** The texts a shared summary goes out with: header, WhatsApp body, email subject. */
import { markdownToWhatsApp } from "../summaryFormat";
import type { SummaryVersion } from "../SummaryVersionPicker";

/** The bold WhatsApp header with the meeting's name and date. */
export function summaryHeader(meetingName: string, meetingDate: string) {
  return `*סיכום פגישה: ${meetingName}*${meetingDate ? `\n📅 ${meetingDate}` : ""}`;
}

/** The summary with the share link under it, when there is one. */
export function withShareLink(summary: string, link: string | null) {
  return link ? `${summary}\n\n🔗 לסיכום המלא ולמשימות: ${link}` : summary;
}

/** The body for the chosen version: the link alone, or the summary with the link under it. */
export function summaryBody(
  version: SummaryVersion,
  summary: string,
  link: string | null,
) {
  return version === "link" && link
    ? `🔗 לסיכום ולמשימות: ${link}`
    : withShareLink(summary, link);
}

/** The WhatsApp message: header, the optional personal note, then the summary. */
export function summaryWhatsAppText(
  header: string,
  messageText: string,
  summaryText: string,
) {
  return [
    header,
    messageText.trim() ? `\n${messageText.trim()}` : "",
    "\n" + markdownToWhatsApp(summaryText),
  ]
    .join("\n")
    .trim();
}

/** The email subject with the meeting's name and date. */
export function summaryEmailSubject(meetingName: string, meetingDate: string) {
  return `סיכום פגישה: ${meetingName}${meetingDate ? ` — ${meetingDate}` : ""}`;
}
