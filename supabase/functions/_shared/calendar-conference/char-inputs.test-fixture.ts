/** Seeded tool arguments, attendee lists and Google events for the calendar-conference characterization. */
import { pick } from "../testing/seeded.ts";

const EMAILS = [
  "a@x.co",
  " B@X.CO ",
  "junk",
  "",
  "c@y.org",
  "a@x.co",
  "d@z.io;e@z.io",
  "f@z.io, g@z.io  h@z.io",
];

function emails(r: () => number): unknown {
  return pick(r, [
    undefined,
    null,
    pick(r, EMAILS),
    [pick(r, EMAILS), pick(r, EMAILS)],
    [{ email: pick(r, EMAILS) }, [pick(r, EMAILS)], 7],
    { email: pick(r, EMAILS) },
  ]);
}

/** Tool arguments as Carmen sends them. */
export function seededArgs(r: () => number): Record<string, unknown> {
  return {
    add_attendee_emails: emails(r),
    attendee_emails: emails(r),
    attendee_email: emails(r),
    carmen_email: emails(r),
    conference_type: pick(r, [
      undefined,
      "zoom",
      "ZOOM",
      "זום",
      "meet",
      "google",
      "גוגל",
      "none",
      "off",
      "teams",
      "",
    ]),
    conference: pick(r, [undefined, "meet", "zoom"]),
    video_type: pick(r, [undefined, "zoom"]),
    add_conference: pick(r, [undefined, true, false]),
    add_video: pick(r, [undefined, true]),
    add_meet: pick(r, [undefined, true]),
  };
}

/** Attendee rows as Google returns them. */
export function seededAttendees(
  r: () => number,
): Array<Record<string, unknown>> | undefined {
  return pick(r, [
    undefined,
    [],
    [
      { email: "A@x.co", responseStatus: "accepted" },
      { email: "junk" },
      null as unknown as Record<string, unknown>,
    ],
    [
      { email: "c@y.org", displayName: "C" },
      { email: "c@y.org", optional: true },
    ],
  ]);
}

/** Named extras such as the client contact. */
export function seededNamed(r: () => number): Array<Record<string, unknown>> {
  return pick(r, [
    [],
    [{ email: "n@x.co", displayName: "Noa" }],
    [
      { email: "a@x.co", displayName: "Dup" },
      { email: "bad" },
      { email: "m@x.co" },
    ],
  ]);
}

const URLS = [
  "https://meet.google.com/abc-defg-hij",
  "https://us02web.zoom.us/j/123",
  "https://teams.microsoft.com/l/x",
  "https://example.com/room",
  "",
];

/** A Google event with any mix of conference hints. */
export function seededEvent(r: () => number): Record<string, unknown> {
  const start = Date.parse("2026-12-14T09:00:00Z");
  const minutes = pick(r, [0, -30, 5, 45, 60, 95]);
  return {
    id: pick(r, ["ev1", "ev/2 x", undefined]),
    htmlLink: pick(r, [undefined, "https://calendar.google.com/e/1"]),
    summary: pick(r, [undefined, "פגישת היכרות", "Kickoff"]),
    start: pick(r, [
      { dateTime: new Date(start).toISOString() },
      { date: "2026-12-14" },
      undefined,
    ]),
    end: { dateTime: new Date(start + minutes * 60_000).toISOString() },
    hangoutLink: pick(r, [
      undefined,
      undefined,
      "https://meet.google.com/hang-out",
    ]),
    conferenceData: pick(r, [
      undefined,
      {
        entryPoints: [
          { entryPointType: "phone", uri: "tel:+1" },
          { entryPointType: "video", uri: pick(r, URLS) },
        ],
      },
      { entryPoints: [{ entryPointType: "more", uri: "https://x.co/more" }] },
      { entryPoints: [{}] },
    ]),
    location: pick(r, [undefined, "", "Office", `Room ${pick(r, URLS)}`]),
    description: pick(r, [
      undefined,
      "",
      "Join https://zoom.us/j/999).",
      "See https://meet.google.com/zzz-yyyy-xxx, thanks",
      "Zoom: https://us02web.zoom.us/j/123",
    ]),
    attendees: seededAttendees(r),
  };
}

/** A URL to classify. */
export function seededUrl(r: () => number): unknown {
  return pick(r, [
    ...URLS,
    null,
    undefined,
    "HTTPS://ZOOM.COM/j/1",
    "https://teams.live.com/m",
  ]);
}
