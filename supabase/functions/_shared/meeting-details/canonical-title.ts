// Canonical meeting list title: "<client> | <topic> | dd.mm.yy".
import { jerusalemYmd } from "../calendarTimeZone.ts";

const MAX_TITLE_CHARS = 80;
const TITLE_SEP = " | ";
/** Topic characters a long client name leaves room for. */
const MIN_TOPIC_CHARS = 20;

function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

/** Matches the client name as whole words, so "AI" is not found inside "Paid". */
function clientNamePattern(clientName: string): RegExp {
  const escaped = clientName.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, "iu");
}

/** Formats a meeting start time as dd.mm.yy by the Israel calendar day. */
export function formatMeetingTitleDate(
  iso: string | null | undefined,
): string | null {
  if (!iso) {
    return null;
  }
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) {
    return null;
  }
  const [year, month, day] = jerusalemYmd(date).split("-");
  return `${day}.${month}.${year.slice(-2)}`;
}

/**
 * Builds the recordings-feed title. Omits a missing client segment; always
 * includes topic when present.
 */
export function formatCanonicalMeetingTitle(parts: {
  clientName?: string | null;
  topic: string;
  meetingStartIso?: string | null;
}): string {
  const topic = parts.topic.trim();
  const clientName = parts.clientName?.trim() || null;
  const date = formatMeetingTitleDate(parts.meetingStartIso);
  const segments = [clientName, topic || null, date].filter(
    (value): value is string => !!value,
  );
  const joined = segments.join(TITLE_SEP);
  if (joined.length <= MAX_TITLE_CHARS) {
    return joined;
  }
  const suffix = date ? `${TITLE_SEP}${date}` : "";
  const budget = MAX_TITLE_CHARS - suffix.length;
  if (!clientName || !topic) {
    return `${clip(clientName ?? topic, budget)}${suffix}`;
  }
  const topicRoom = Math.min(topic.length, MIN_TOPIC_CHARS) + TITLE_SEP.length;
  const prefix = `${clip(clientName, budget - topicRoom)}${TITLE_SEP}`;
  return `${prefix}${clip(topic, budget - prefix.length)}${suffix}`;
}

/** Drops a known client name and common separators from a calendar event title. */
export function deriveTopicFromCalendarTitle(
  eventTitle: string,
  clientName: string | null | undefined,
): string {
  const title = eventTitle.trim();
  if (!title) {
    return title;
  }
  if (!clientName?.trim()) {
    return title;
  }
  const stripped = title
    .replace(clientNamePattern(clientName), "")
    .replace(/^[\s|–—\-:,]+/, "")
    .replace(/[\s|–—\-:,]+$/, "")
    .trim();
  return stripped || title;
}

/**
 * Uses the summary model's title as the topic segment, without repeating the
 * client name when the model already prefixed it.
 */
export function deriveTopicFromSummaryTitle(
  summaryTitle: string,
  clientName: string | null | undefined,
): string {
  const title = summaryTitle.trim();
  if (!title) {
    return title;
  }
  const separators = /[|–—-]/;
  const parts = title
    .split(separators)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length >= 2 && clientName?.trim()) {
    if (clientNamePattern(clientName).test(parts[0])) {
      return parts.slice(1).join(" — ").trim() || title;
    }
  }
  return deriveTopicFromCalendarTitle(title, clientName);
}
