/** A fake Google (token refresh, calendar list, events) with seeded answers for the calendar match characterization test. */
import { pick } from "../testing/seeded.ts";

/** The run's log of Google calls and the seeded world. */
export const google = {
  log: [] as Array<string>,
  refresh: [] as Array<unknown>,
  listOk: true,
  calendars: [] as Array<Record<string, unknown>>,
  events: {} as Record<string, Array<Record<string, unknown>>>,
  failCalendar: "",
  throwFor: "",
};

const TITLES = [
  "פגישת סטטוס אקסיטו",
  "Acme Ltd weekly",
  "Zoom meeting",
  "פגישה",
  "acme sync",
  "",
  "זום עם לקוח אחר",
  "Team",
];
const DESCS = [
  "Join Zoom Meeting https://zoom.us/j/1",
  "Join Zoom Meeting https://zoom.us/j/1",
  "https://meet.google.com/x",
  "",
  "us02web.zoom.us/j/2",
];

function seededEvent(
  r: () => number,
  i: number,
  base: number,
): Record<string, unknown> {
  const start = base + (Math.floor(r() * 9) - 4) * 15 * 60_000;
  return {
    id: pick(r, [`e${i}`, `e${i % 2}`, undefined]),
    status: pick(r, ["confirmed", "confirmed", "confirmed", "cancelled"]),
    summary: pick(r, TITLES),
    description: pick(r, DESCS),
    location: pick(r, [undefined, "zoom.com/my/room"]),
    conferenceData: pick(r, [
      undefined,
      { entryPoints: [{ uri: "https://zoom.us/j/9" }, {}] },
    ]),
    start: pick(r, [
      { dateTime: new Date(start).toISOString() },
      { dateTime: new Date(start).toISOString() },
      { dateTime: new Date(start).toISOString() },
      { date: "2026-12-12" },
      { dateTime: "nope" },
    ]),
    end: pick(r, [
      undefined,
      { dateTime: new Date(start + 45 * 60_000).toISOString() },
    ]),
  };
}

/** Seeds Google's answers around the recording start. */
export function seedGoogle(r: () => number, base: number): void {
  google.refresh = Array.from({ length: 6 }, () =>
    pick(r, [
      { access_token: "fresh", expires_in: 3600 },
      { error: "invalid_grant" },
      { error: "other" },
      "not json",
    ]),
  );
  google.listOk = r() < 0.7;
  google.calendars = pick(r, [
    [],
    [
      { id: "primary", primary: true },
      { id: "team@x", selected: true },
    ],
    [
      { id: "hidden", selected: false },
      { id: "gone", deleted: true },
      { id: "own", primary: true, selected: false },
    ],
  ]);
  const n = 1 + Math.floor(r() * 4);
  google.events = {};
  for (const cal of ["primary", "team@x", "own"]) {
    google.events[cal] = Array.from({ length: n }, (_, i) =>
      seededEvent(r, i, base),
    );
  }
  google.failCalendar = pick(r, ["", "", "team@x"]);
  google.throwFor = pick(r, ["", "", "", "at-u2"]);
}

/** The fake fetch. */
export function fakeGoogleFetch(
  input: string | URL | Request,
  init: RequestInit = {},
): Promise<Response> {
  const url = String(input);
  const auth =
    (init.headers as Record<string, string> | undefined)?.Authorization ?? "";
  google.log.push(
    `${init.method ?? "GET"} ${url} ${auth} ${init.body ? String(init.body) : ""}`,
  );
  if (google.throwFor && auth.endsWith(google.throwFor)) {
    return Promise.reject(new Error("network"));
  }
  if (url.startsWith("https://oauth2.googleapis.com/token")) {
    const body = google.refresh.shift();
    return Promise.resolve(
      new Response(
        typeof body === "string" ? body : JSON.stringify(body ?? {}),
        { status: 200 },
      ),
    );
  }
  if (url.includes("/calendarList")) {
    return Promise.resolve(
      new Response(JSON.stringify({ items: google.calendars }), {
        status: google.listOk ? 200 : 403,
      }),
    );
  }
  const cal = decodeURIComponent(
    url.split("/calendars/")[1]?.split("/events")[0] ?? "",
  );
  if (cal === google.failCalendar) {
    return Promise.resolve(new Response("{}", { status: 500 }));
  }
  return Promise.resolve(
    new Response(JSON.stringify({ items: google.events[cal] ?? [] }), {
      status: 200,
    }),
  );
}
