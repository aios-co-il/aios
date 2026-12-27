// Two senders asking for one meeting get one bot (the assistant's calendar round and the
// link pasted in WhatsApp each sent one on 2026-12-27). Runs the served handler.
import { assert, assertEquals } from "jsr:@std/assert@1";
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";

const ENTRY = new URL("./index.ts", import.meta.url);
const SUPABASE_URL = "https://fake.supabase.co";
const TENANT = "11111111-1111-4111-8111-111111111111";
const MEETING = "https://teams.microsoft.com/meet/39079358498?p=520y2R";

type Session = Record<string, unknown>;

/** A session whose bot sits in MEETING since a minute ago. */
function sessionInMeeting(over: Session = {}): Session {
  return {
    id: "session-first",
    tenant_id: TENANT,
    meeting_url: MEETING,
    status: "in_meeting",
    scheduled_start: new Date(Date.now() - 60_000).toISOString(),
    external_bot_id: "bot-first",
    voice_mode: "off",
    client_id: null,
    lead_id: null,
    agency_id: null,
    campaigner_ids: [],
    summary_scope: "auto",
    ...over,
  };
}

/** The handler's answer with these sessions stored, the bots it created and its updates. */
async function dispatch(
  sessions: Array<Session>,
  body: Record<string, unknown> = {},
) {
  const tables: Record<string, Array<Session>> = {
    meeting_bot_sessions: sessions,
    tenants: [{ id: TENANT, meeting_voice_enabled: true }],
  };
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    tables,
    stateful: true,
    other: (url) =>
      url.pathname.startsWith("/api/v1/bot")
        ? Response.json({ id: "bot-new" })
        : new Response("not found", { status: 404 }),
  });
  const env = {
    SUPABASE_URL,
    SUPABASE_ANON_KEY: "anon-key",
    SUPABASE_SERVICE_ROLE_KEY: "service-key",
    RECALL_API_KEY: "recall-key",
    APP_URL: "https://app.test",
  };
  return await withRuntime({ env, fetch: http.fetch }, async () => {
    const handler = await servedHandler(ENTRY);
    const response = await handler(
      new Request("https://fn.local/", {
        method: "POST",
        headers: { Authorization: "Bearer service-key" },
        body: JSON.stringify({
          tenant_id: TENANT,
          meeting_url: MEETING,
          ...body,
        }),
      }),
    );
    return {
      status: response.status,
      answer: await response.json(),
      botsCreated: http.calls.filter(
        (c) => c.method === "POST" && c.url.pathname.startsWith("/api/v1/bot"),
      ).length,
      updates: http.calls.filter((c) => c.method === "PATCH"),
      stored: tables.meeting_bot_sessions.map((s) => s.id),
    };
  });
}

Deno.test("a second request for a meeting sends no second bot", async () => {
  const run = await dispatch([sessionInMeeting()]);
  assertEquals(run.status, 200);
  assertEquals(run.botsCreated, 0);
  assertEquals(run.answer.success, true);
  assertEquals(run.answer.already_joined, true);
  assertEquals(run.answer.session_id, "session-first");
  assertEquals(run.answer.bot_id, "bot-first");
  assertEquals(run.stored, ["session-first"]);
  assertEquals(run.updates, []);
});

Deno.test(
  "the second request's client goes to a session without one",
  async () => {
    const target = { client_id: "client-own", summary_scope: "client" };
    const run = await dispatch([sessionInMeeting()], target);
    assertEquals(run.botsCreated, 0);
    assertEquals(run.updates.length, 1);
    const [{ url, body }] = run.updates;
    assertEquals(url.searchParams.get("id"), "eq.session-first");
    assertEquals(url.searchParams.get("tenant_id"), `eq.${TENANT}`);
    assertEquals(body, {
      client_id: "client-own",
      lead_id: null,
      agency_id: null,
      campaigner_ids: [],
      summary_scope: "client",
    });
  },
);

Deno.test("a client already chosen is kept", async () => {
  const run = await dispatch(
    [sessionInMeeting({ client_id: "client-first", summary_scope: "client" })],
    { client_id: "client-own", summary_scope: "client" },
  );
  assertEquals(run.botsCreated, 0);
  assertEquals(run.updates, []);
});

const HOUR_MS = 3_600_000;

/** The moment this many milliseconds from now. */
function startsIn(ms: number): string {
  return new Date(Date.now() + ms).toISOString();
}

for (const [name, session, body] of [
  ["the first bot already left", { status: "done" }, {}],
  ["the bot is another organization's", { tenant_id: "other" }, {}],
  [
    "the bot is in another meeting",
    { meeting_url: "https://teams.microsoft.com/meet/111" },
    {},
  ],
  [
    "an old session never ended",
    { scheduled_start: startsIn(-9 * HOUR_MS) },
    {},
  ],
  [
    "the bot waits for a later meeting",
    { scheduled_start: startsIn(24 * HOUR_MS) },
    {},
  ],
  [
    "a speaking bot is asked for and a silent one is in",
    {},
    { voice_mode: "live" },
  ],
] as Array<[string, Session, Record<string, unknown>]>) {
  Deno.test(`a bot is sent when ${name}`, async () => {
    const run = await dispatch([sessionInMeeting(session)], body);
    assertEquals(run.status, 200);
    assertEquals(run.botsCreated, 1);
    assertEquals(run.answer.bot_id, "bot-new");
    assert(!run.answer.already_joined);
  });
}
