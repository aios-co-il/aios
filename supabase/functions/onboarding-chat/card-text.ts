import type { QuestionSet } from "./config.ts";
import { CONTACT_KEYS } from "./contact.ts";
import type { CardLink } from "./links.ts";
import { KNOWN_LABELS } from "./prompt.ts";

/**
 * The answers as text for the client's or lead's card: what he told Lilo on the site first (so a
 * question the bot skipped because of it isn't lost), then each question and its answer, then
 * every link he sent. A chat from the general link says that its phone was only typed in.
 */
export function answersText(
  set: QuestionSet,
  answers: Record<string, string>,
  known: Record<string, string> = {},
  links: Array<CardLink> = [],
): string {
  const lines = ["שיחת אונבורדינג: תשובות בעל העסק", ""];
  // On the general link the details he gave are among the answers below.
  const fromGeneralLink = CONTACT_KEYS.phone in answers;
  if (fromGeneralLink) {
    lines.push(
      "הגיע מהקישור הכללי ושויך לפי הטלפון שהקליד. הטלפון לא אומת.",
      "",
    );
  }
  const knownLines = Object.entries(KNOWN_LABELS)
    .filter(([key]) => !fromGeneralLink && known[key]?.trim())
    .map(([key, label]) => `${label}: ${known[key].trim()}`);
  if (knownLines.length > 0) {
    lines.push("## מה שסיפר לפני השיחה", ...knownLines, "");
  }
  let section = "";
  for (const q of set.questions) {
    if (q.section && q.section !== section) {
      section = q.section;
      lines.push(`## ${section}`);
    }
    lines.push(`${q.text}\n${answers[q.key]?.trim() || "(לא נענתה)"}`, "");
  }
  // Answers to questions no longer in the set (a link open when the set changed) still reach the card.
  const keys = new Set(set.questions.map((q) => q.key));
  const earlier = Object.entries(answers).filter(
    ([key, answer]) => !keys.has(key) && answer?.trim(),
  );
  if (earlier.length > 0) {
    lines.push("## תשובות לשאלות קודמות");
    lines.push(
      ...earlier.map(([key, answer]) => `${key}: ${answer.trim()}`),
      "",
    );
  }
  if (links.length > 0) {
    lines.push("## קישורים ששלח", ...links.map((l) => `${l.name}: ${l.url}`));
  }
  return lines.join("\n").trim();
}
