// Canonical meeting list title: "<client> | <topic> | dd.mm.yy".

const MAX_TITLE_CHARS = 80;
const TITLE_SEP = " | ";

/** Formats a meeting start time as dd.mm.yy in the tenant's local calendar day (UTC). */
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
  const dd = String(date.getUTCDate()).padStart(2, "0");
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const yy = String(date.getUTCFullYear()).slice(-2);
  return `${dd}.${mm}.${yy}`;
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
  if (!topic) {
    return joined.slice(0, MAX_TITLE_CHARS);
  }
  const prefix = clientName ? `${clientName}${TITLE_SEP}` : "";
  const suffix = date ? `${TITLE_SEP}${date}` : "";
  const budget = MAX_TITLE_CHARS - prefix.length - suffix.length;
  const clippedTopic =
    budget >= 4
      ? `${topic.slice(0, Math.max(1, budget - 1))}…`
      : topic.slice(0, MAX_TITLE_CHARS);
  return `${prefix}${clippedTopic}${suffix}`.slice(0, MAX_TITLE_CHARS);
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
  const normalizedTitle = title.toLocaleLowerCase("he");
  const normalizedClient = clientName.trim().toLocaleLowerCase("he");
  let stripped = title;
  if (normalizedTitle.includes(normalizedClient)) {
    const pattern = new RegExp(
      clientName.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "iu",
    );
    stripped = stripped.replace(pattern, "");
  }
  stripped = stripped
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
    const clientNorm = clientName.trim().toLocaleLowerCase("he");
    if (parts[0].toLocaleLowerCase("he").includes(clientNorm)) {
      return parts.slice(1).join(" — ").trim() || title;
    }
  }
  return deriveTopicFromCalendarTitle(title, clientName);
}
