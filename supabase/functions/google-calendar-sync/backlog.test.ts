/**
 * google-calendar-sync on a user who fell far behind (#2706): thousands of
 * changed events must cost few task queries and end in a saved sync token,
 * and only tasks of the user's own orgs may change.
 */
import { assert, assertEquals } from "jsr:@std/assert@1";
import {
  fakeSupabaseHttp,
  type HttpCall,
} from "../_shared/testing/fake-supabase-http.ts";
import { handleCalendarSync } from "./handler.ts";

const SUPABASE_URL = "http://supabase.test";
const USER = "33333333-3333-4333-8333-333333333333";
const ORG = "44444444-4444-4444-8444-444444444444";
const OTHER_ORG = "55555555-5555-4555-8555-555555555555";
const PAGE = 250;

/** A linked task due 2026-12-01 09:00 for 30 minutes. */
function task(id: string, eventId: string, tenantId = ORG) {
  return {
    id,
    tenant_id: tenantId,
    title: "Call",
    due_date: "2026-12-01",
    due_time: "09:00:00",
    duration_minutes: 30,
    google_calendar_event_id: eventId,
  };
}

/** Event `i`, a half-hour call at 10:00 Jerusalem on 2026-12-02. */
function event(i: number, idSuffix = "") {
  return {
    id: `ev-${i}${idSuffix}`,
    status: i === 7 ? "cancelled" : "confirmed",
    summary: "Call",
    start: { dateTime: "2026-12-02T08:00:00Z" },
    end: { dateTime: "2026-12-02T08:30:00Z" },
  };
}

/** Google's list: `total` changes since the old token; without it, one event and a new token. */
function eventList(total: number, url: URL, idSuffix: string): Response {
  if (!url.searchParams.get("syncToken")) {
    return Response.json({ items: [event(1)], nextSyncToken: "from-window" });
  }
  const from = Number(url.searchParams.get("pageToken") ?? 0);
  const count = Math.min(PAGE, total - from);
  const items = Array.from({ length: count }, (_, i) =>
    event(from + i, idSuffix),
  );
  const next = from + PAGE;
  return Response.json(
    next < total
      ? { items, nextPageToken: String(next) }
      : { items, nextSyncToken: "from-changes" },
  );
}

/** Syncs the user with `total` changed events; the answer and every request. */
async function sync(
  total: number,
  failing: Record<string, string> = {},
  idSuffix = "",
) {
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    failing,
    tables: {
      calendar_tokens: [
        {
          user_id: USER,
          access_token: "token",
          refresh_token: "refresh",
          expires_at: "2999-01-01T00:00:00Z",
          next_sync_token: "old",
        },
      ],
      tenant_users: [{ user_id: USER, tenant_id: ORG }],
      tasks: [
        task("moved", "ev-2400"),
        task("cancelled", "ev-7"),
        task("other-org", "ev-8", OTHER_ORG),
        {
          ...task("same", "ev-9"),
          due_date: "2026-12-02",
          due_time: "10:00:00",
        },
      ],
    },
    other: (url) => eventList(total, url, idSuffix),
  });
  const realFetch = globalThis.fetch;
  Deno.env.set("SUPABASE_URL", SUPABASE_URL);
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-key");
  globalThis.fetch = http.fetch;
  try {
    const res = await handleCalendarSync(
      new Request(`${SUPABASE_URL}/functions/v1/google-calendar-sync`, {
        method: "POST",
        headers: { Authorization: "Bearer service-key" },
        body: JSON.stringify({ user_id: USER }),
      }),
    );
    return { status: res.status, body: await res.json(), calls: http.calls };
  } finally {
    globalThis.fetch = realFetch;
  }
}

/** The requests of one method to one table. */
function requests(calls: Array<HttpCall>, method: string, table: string) {
  return calls.filter(
    (c) => c.method === method && c.url.pathname === `/rest/v1/${table}`,
  );
}

/** The sync tokens a run saved. */
function savedTokens(calls: Array<HttpCall>) {
  return requests(calls, "PATCH", "calendar_tokens").map(
    (c) => (c.body as Record<string, unknown>).next_sync_token,
  );
}

const options = { sanitizeOps: false, sanitizeResources: false };

Deno.test(
  "2,500 changed events: few task queries, token saved",
  options,
  async () => {
    const { status, body, calls } = await sync(2500);

    assertEquals(status, 200);
    assertEquals(body, { ok: true, updated: 1, completed: 1, events: 2500 });
    assert(requests(calls, "GET", "tasks").length <= 25);
    assertEquals(savedTokens(calls), ["from-changes"]);
  },
);

Deno.test(
  "only the user's orgs' tasks that differ from their event change",
  options,
  async () => {
    const { calls } = await sync(2500);

    const written = requests(calls, "PATCH", "tasks").map((c) => [
      c.url.searchParams.get("id"),
      c.url.searchParams.get("tenant_id"),
      c.body,
    ]);
    assertEquals(
      written.sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
      [
        [
          "eq.cancelled",
          `eq.${ORG}`,
          { status: "done", google_calendar_event_id: null },
        ],
        [
          "eq.moved",
          `eq.${ORG}`,
          {
            due_date: "2026-12-02",
            due_time: "10:00:00",
            duration_minutes: 30,
          },
        ],
      ],
    );
  },
);

Deno.test(
  "more changes than the page limit: the window gives a new token",
  options,
  async () => {
    const { status, body, calls } = await sync(20 * PAGE + 1);

    assertEquals(status, 200);
    assertEquals(body.updated, 1);
    assertEquals(savedTokens(calls), ["from-window"]);
  },
);

Deno.test(
  "a failed task read answers 500 and keeps the old token",
  options,
  async () => {
    const { status, calls } = await sync(10, { tasks: "read failed" });

    assertEquals(status, 500);
    assertEquals(savedTokens(calls), []);
  },
);

Deno.test(
  "long event ids: every task query's URL stays short",
  options,
  async () => {
    const { status, calls } = await sync(100, {}, "x".repeat(1000));

    const urls = requests(calls, "GET", "tasks").map((c) => c.url.href.length);
    assertEquals(status, 200);
    assert(Math.max(...urls) < 8000);
    assertEquals(savedTokens(calls), ["from-changes"]);
  },
);
