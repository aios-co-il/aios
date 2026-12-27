import { matchClientFromParticipantEmails } from "../client-email-match.ts";
import type { CalendarClient, CalendarEventLike } from "./types.ts";

function calendarEventText(event: CalendarEventLike): string {
  const conferenceUris =
    event.conferenceData?.entryPoints
      ?.map((entry) => entry.uri || "")
      .join(" ") || "";
  return [
    event.summary,
    event.description,
    event.location,
    event.hangoutLink,
    conferenceUris,
  ]
    .filter(Boolean)
    .join(" ");
}

export function isZoomCalendarEvent(event: CalendarEventLike): boolean {
  const text = calendarEventText(event);
  return (
    /(?:https?:\/\/)?(?:[\w.-]+\.)?zoom\.(?:us|com)\//i.test(text) ||
    /(?:^|\s)(?:zoom|זום)(?:\s|$)/i.test(event.summary || "")
  );
}

/** The numeric ids of the Zoom meetings the text links to. */
export function zoomMeetingIds(text: string): Array<string> {
  return [
    ...text.matchAll(/zoom\.(?:us|com)\/(?:j|w|s|wc\/join)\/(\d+)/gi),
  ].map((match) => match[1]);
}

/** Whether the event links to a different Zoom meeting than the one recorded; false when either has no meeting id. */
export function linksAnotherZoomMeeting(
  event: CalendarEventLike,
  meetingUrl?: string | null,
): boolean {
  const [recordedId] = zoomMeetingIds(meetingUrl ?? "");
  const eventIds = zoomMeetingIds(calendarEventText(event));
  return !!recordedId && eventIds.length > 0 && !eventIds.includes(recordedId);
}

export function normalizeCalendarMatchText(value: string): string {
  return value
    .normalize("NFKD")
    .toLocaleLowerCase("he")
    .replace(/[\u0591-\u05C7]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function clientNameVariants(name: string): Array<string> {
  const normalized = normalizeCalendarMatchText(name);
  const withoutLegalSuffix = normalized
    .replace(/\b(?:בעמ|ltd|limited|inc|llc)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  return [...new Set([normalized, withoutLegalSuffix])].filter(
    (value) => value.replace(/\s/g, "").length >= 3,
  );
}

export function matchClientFromCalendarTitle(
  title: string,
  clients: Array<CalendarClient>,
): CalendarClient | null {
  const normalizedTitle = ` ${normalizeCalendarMatchText(title)} `;
  const matches = clients
    .flatMap((client) =>
      clientNameVariants(client.name)
        .filter((variant) => normalizedTitle.includes(` ${variant} `))
        .map((variant) => ({ client, score: variant.length })),
    )
    .sort((a, b) => b.score - a.score);

  if (matches.length === 0) {
    return null;
  }
  const bestScore = matches[0].score;
  const bestIds = new Set(
    matches
      .filter((match) => match.score === bestScore)
      .map((match) => match.client.id),
  );
  return bestIds.size === 1 ? matches[0].client : null;
}

/** Collects attendee emails Google Calendar returned on an event. */
export function participantEmailsFromEvent(
  event: CalendarEventLike,
): Array<string> {
  return (event.attendees ?? [])
    .map((attendee) => attendee.email?.trim() ?? "")
    .filter((email) => email.includes("@"));
}

/** Picks a client from participant emails when the title alone was ambiguous. */
export function matchClientFromCalendarParticipants(
  event: CalendarEventLike,
  clients: Array<CalendarClient>,
  hostEmail?: string | null,
): CalendarClient | null {
  const matched = matchClientFromParticipantEmails(
    participantEmailsFromEvent(event),
    clients,
    hostEmail ? [hostEmail] : [],
  );
  return matched ?? null;
}

export function isMeaningfulEventTitle(title: string): boolean {
  const normalized = normalizeCalendarMatchText(title);
  return (
    !!normalized &&
    !new Set([
      "zoom meeting",
      "פגישת zoom",
      "פגישת זום",
      "meeting",
      "פגישה",
    ]).has(normalized)
  );
}
