/**
 * One seeded world for the google-calendar-sync characterization test: the
 * caller (service role for a user, the user, or neither), the user's
 * calendar token, the tasks linked to Google events, Google's answers and
 * which read fails.
 */
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import { pick, rng } from "../_shared/testing/seeded.ts";
import { google } from "./gcal-google.test-fixture.ts";

export const SUPABASE_URL = "http://supabase.test";
const USER = "33333333-3333-4333-8333-333333333333";
const TENANT = "44444444-4444-4444-8444-444444444444";

const CALLERS = [
  { auth: "Bearer service-key", body: { user_id: USER } },
  { auth: "Bearer service-key", body: { user_id: USER } },
  { auth: "Bearer xservice-keyx", body: { user_id: USER } },
  { auth: "Bearer user-token", body: { user_id: USER } },
  { auth: "Bearer user-token", body: {} },
  { auth: "Bearer user-token", body: {} },
  { auth: "Bearer user-token", body: "not-json" },
  { auth: "Bearer bad", body: {} },
  { auth: null, body: null },
];

/** The user's calendar token row, if they have one. */
function tokenRows(rnd: () => number): Array<Record<string, unknown>> {
  if (rnd() < 0.08) {
    return [];
  }
  return [
    {
      user_id: USER,
      access_token: "old-token",
      refresh_token: "refresh-1",
      expires_at: pick(rnd, [
        "2026-11-25T10:00:00Z",
        "2026-11-25T09:00:30Z",
        "2026-11-25T09:00:45Z",
        "2026-11-25T08:00:00Z",
      ]),
      next_sync_token: pick(rnd, [null, "", "sync-old"]),
    },
  ];
}

/** Tasks linked to some of the events. */
function taskRows(rnd: () => number): Array<Record<string, unknown>> {
  return [0, 1, 2, 3, 4]
    .filter(() => rnd() < 0.6)
    .map((i) => ({
      id: `task-${i}`,
      tenant_id: TENANT,
      title: pick(rnd, ["Task 1", "Call Acme", null]),
      due_date: "2026-11-01",
      due_time: "09:00:00",
      duration_minutes: 30,
      google_calendar_event_id: `ev-${i}`,
    }));
}

/** The seeded world: the request, the environment and the fake network. */
export function world(seed: number) {
  const rnd = rng(seed);
  const caller = pick(rnd, CALLERS);
  const env: Record<string, string> = {
    SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: "service-key",
    SUPABASE_ANON_KEY: "anon-key",
  };
  if (rnd() < 0.9) {
    env.GOOGLE_CLIENT_ID = "client-id";
    env.GOOGLE_CLIENT_SECRET = "client-secret";
  }
  const fail = pick(rnd, ["", "", "", "", "", "calendar_tokens", "tasks"]);
  const g = google(rnd);
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    users: { "user-token": USER },
    tables: {
      calendar_tokens: tokenRows(rnd),
      tasks: taskRows(rnd),
      tenant_users: [{ user_id: USER, tenant_id: TENANT }],
    },
    failing: fail ? { [fail]: "read failed" } : {},
    other: (url) => g.answer(url),
  });
  const method = rnd() < 0.04 ? "OPTIONS" : "POST";
  /** A fresh request for the run. */
  function request(): Request {
    const url = `${SUPABASE_URL}/functions/v1/google-calendar-sync`;
    const headers = caller.auth ? { Authorization: caller.auth } : undefined;
    if (method === "OPTIONS") {
      return new Request(url, { method, headers });
    }
    const body =
      caller.body === null
        ? undefined
        : typeof caller.body === "string"
          ? caller.body
          : JSON.stringify(caller.body);
    return new Request(url, { method, headers, body });
  }
  return { request, env, fetch: http.fetch, http };
}
