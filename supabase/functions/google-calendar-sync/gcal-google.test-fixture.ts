/**
 * Google's side of one seeded google-calendar-sync world: the OAuth refresh
 * answer and the pages of calendar events, events of every shape included.
 */
import { pick } from "../_shared/testing/seeded.ts";

type Json = Record<string, unknown>;

const STARTS = [
  "2026-11-25T10:00:00Z",
  "2026-11-25T23:30:00+02:00",
  "2026-03-27T00:30:00Z",
  "2026-10-25T00:30:00Z",
];

/** One event as Google lists it, sometimes cancelled, all-day or unnamed. */
function event(rnd: () => number, i: number): Json {
  if (rnd() < 0.05) {
    return { status: "confirmed" };
  }
  const start = pick(rnd, STARTS);
  const ev: Json = { id: `ev-${i % 5}`, status: "confirmed" };
  if (rnd() < 0.15) {
    ev.status = "cancelled";
    return ev;
  }
  if (rnd() < 0.1) {
    ev.start = { date: "2026-11-25" };
  } else {
    ev.start = { dateTime: start };
    const minutes = pick(rnd, [null, 2, 30, 61, 90]);
    if (minutes !== null) {
      const end = new Date(new Date(start).getTime() + minutes * 60000);
      ev.end = { dateTime: end.toISOString() };
    }
  }
  ev.summary = pick(rnd, [undefined, "", "Call Acme", "Task 1", 42]);
  return ev;
}

/** The answers the calendar list gives, one per request, in order. */
function pages(rnd: () => number): Array<Response> {
  const out: Array<Response> = [];
  if (rnd() < 0.1) {
    out.push(new Response("gone", { status: 410 }));
  }
  const count = rnd() < 0.05 ? 25 : 1 + Math.floor(rnd() * 3);
  let n = 0;
  for (let p = 0; p < count; p++) {
    if (rnd() < 0.06) {
      out.push(new Response("rate limited ".repeat(40), { status: 429 }));
      return out;
    }
    const last = p === count - 1;
    const items = Array.from({ length: Math.floor(rnd() * 4) }, () =>
      event(rnd, n++),
    );
    const page: Json = rnd() < 0.1 ? {} : { items };
    if (!last) {
      page.nextPageToken = `page-${p + 1}`;
    } else if (rnd() < 0.8) {
      page.nextSyncToken = "sync-new";
    }
    out.push(Response.json(page));
  }
  return out;
}

/** Google's answers for one world: the token refresh and the event pages. */
export function google(rnd: () => number) {
  const refresh = pick(rnd, [
    { access_token: "fresh-token", expires_in: 3600 },
    { access_token: "fresh-token", expires_in: 3600 },
    { error: "invalid_grant" },
    { error: "server_error" },
    {},
  ]);
  const answers = pages(rnd);
  let next = 0;
  /** One request to Google. */
  function answer(url: URL): Response {
    if (url.hostname === "oauth2.googleapis.com") {
      return Response.json(refresh);
    }
    return answers[next++] ?? Response.json({ items: [] });
  }
  return { answer };
}
