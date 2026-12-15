/**
 * The morning brief (BRIEF_CRON) for the brief recipients: at most
 * BRIEF_MAX_LINES lines, deterministic, laid out for WhatsApp (aios#1724): a
 * bold title, then one block per section with an emoji and a bold label, a
 * blank line between blocks, and a client's quote cut to BRIEF_QUOTE_WORDS words. Sections: what needs the reader's
 * decision (up to five items with short codes), one line counting the
 * client-card drafts waiting for approval with a link to the page that
 * approves them, the team's open items (team mode) and what Carmen already did in the last 24 hours. Read-only: the
 * short codes point at findings in the app; a parser for replies to the brief
 * is AIO-251 phase 2.
 */
import { dayMonth } from "../calendar/day-month.ts";
import { firstName } from "../dispatch/message.ts";

export const BRIEF_MAX_LINES = 24;
export const BRIEF_MAX_DECISIONS = 5;
export const BRIEF_MAX_TEAM_LINES = 3;
/** The words of a quote a decision keeps; a longer quote is cut with an ellipsis. */
export const BRIEF_QUOTE_WORDS = 10;

const NUMBER_EMOJI = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣"];

export type BriefItem = { short_code: number; summary_he: string };

/** Live card_stale_group drafts the reader may approve; `link` opens the card-drafts page. */
export type PendingDrafts = { count: number; link: string | null };

/** The card-drafts page link for a tenant (app-link.ts); null when it cannot be built. */
export type CardDraftsLink = (
  tenantId: string,
) => Promise<PendingDrafts["link"]>;

export type BriefInput = {
  recipientName: string;
  now: Date;
  decisions: Array<BriefItem>;
  pendingDrafts: PendingDrafts;
  team: Array<{ name: string; open: number }>;
  activity: { autoCleared: number; messages: number };
};

/** The brief text for one reader, at most BRIEF_MAX_LINES lines. */
export function composeMorningBrief(input: BriefInput): string {
  const name = firstName(input.recipientName);
  const day = dayMonth(input.now);
  const blocks = [
    [`☀️ *בוקר טוב${name ? ` ${name}` : ""}, הסיכום של כרמן ל־${day}*`],
    decisionLines(input.decisions, input.pendingDrafts.count > 0),
    draftLines(input.pendingDrafts),
    teamLines(input.team),
    activityLines(input.activity),
  ].filter((block) => block.length > 0);
  const lines = blocks.flatMap((block, index) =>
    index === 0 ? block : ["", ...block],
  );
  return lines.slice(0, BRIEF_MAX_LINES).join("\n");
}

/**
 * Up to five items with their codes, or 'all is well' when nothing needs the
 * reader at all: with drafts waiting, the drafts block stands alone instead.
 */
function decisionLines(
  decisions: Array<BriefItem>,
  draftsWaiting: boolean,
): Array<string> {
  if (!decisions.length) {
    return draftsWaiting ? [] : ["✅ הכל תקין, אין משהו שדורש החלטה שלך."];
  }
  const shown = decisions.slice(0, BRIEF_MAX_DECISIONS);
  const more = decisions.length - shown.length;
  return [
    "❗ *מחכה להחלטה שלך*",
    ...shown.map(
      (item, index) =>
        `${NUMBER_EMOJI[index]} #${item.short_code} ${shortQuotes(item.summary_he)}`,
    ),
    ...(more > 0 ? [`ועוד ${more} פתוחים במערכת`] : []),
  ];
}

/** The text with every quoted passage cut to BRIEF_QUOTE_WORDS words. */
export function shortQuotes(text: string): string {
  return text.replace(/"([^"]*)"/g, (_quote, inner: string) => {
    const words = inner.trim().split(/\s+/);
    if (words.length <= BRIEF_QUOTE_WORDS) {
      return `"${inner}"`;
    }
    const kept = words.slice(0, BRIEF_QUOTE_WORDS).join(" ").replace(/…$/, "");
    return `"${kept}…"`;
  });
}

/** The drafts waiting for approval, with the page link; nothing when none waits. */
function draftLines({ count, link }: PendingDrafts): Array<string> {
  if (count <= 0) {
    return [];
  }
  const waiting =
    count === 1
      ? "📝 *עדכון אחד לכרטיס לקוח מחכה לאישור*"
      : `📝 *${count} עדכונים לכרטיסי לקוחות מחכים לאישור*`;
  return [waiting, link ?? "באפליקציה, בעמוד טיוטות הכרטיסים"];
}

/** The busiest people first, at most BRIEF_MAX_TEAM_LINES. */
function teamLines(team: BriefInput["team"]): Array<string> {
  const busy = team
    .filter((member) => member.open > 0)
    .sort((a, b) => b.open - a.open);
  if (!busy.length) {
    return [];
  }
  return [
    "👥 *הצוות*",
    ...busy
      .slice(0, BRIEF_MAX_TEAM_LINES)
      .map(
        (member) =>
          `• ${member.name}: ${member.open === 1 ? "פריט פתוח אחד" : `${member.open} פריטים פתוחים`}`,
      ),
  ];
}

/** What Carmen did in the last day, on one line; nothing when she did nothing. */
function activityLines(activity: BriefInput["activity"]): Array<string> {
  const parts = [
    activity.autoCleared === 1
      ? "ממצא אחד נסגר"
      : activity.autoCleared > 1
        ? `${activity.autoCleared} ממצאים נסגרו`
        : null,
    activity.messages === 1
      ? "הודעה אחת לצוות"
      : activity.messages > 1
        ? `${activity.messages} הודעות לצוות`
        : null,
  ].filter((part): part is string => part !== null);
  return parts.length ? ["✅ *מה עשיתי ב־24 שעות*", parts.join(" · ")] : [];
}
