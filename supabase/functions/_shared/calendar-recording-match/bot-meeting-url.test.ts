import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import { enrichRecordingFromCalendar } from "./enrich.ts";

const DAILY = {
  id: "daily",
  summary: "לוז יומי",
  location: "https://us06web.zoom.us/j/111111111?pwd=x",
  start: { dateTime: "2026-12-23T07:30:00Z" },
  end: { dateTime: "2026-12-23T07:45:00Z" },
};

/** An admin client that answers the bot link and logs every chain. */
function world(meetingUrl: string | null, error: unknown = null) {
  const log: Array<string> = [];
  const admin = {
    from(table: string) {
      const ops: Array<string> = [table];
      const chain: Record<string, unknown> = {};
      for (const op of ["select", "update", "eq", "in", "is"]) {
        chain[op] = (...args: Array<unknown>) => {
          ops.push(`${op}(${args.map((a) => JSON.stringify(a)).join(",")})`);
          return chain;
        };
      }
      chain.then = (ok: (v: unknown) => unknown) => {
        log.push(ops.join("."));
        const rows = meetingUrl
          ? [{ external_bot_id: "bot-1", meeting_url: meetingUrl }]
          : [];
        return Promise.resolve({
          data: table === "meeting_bot_sessions" && !error ? rows : null,
          error: table === "meeting_bot_sessions" ? error : null,
        }).then(ok);
      };
      return chain;
    },
  };
  return { admin, log };
}

function enrich(admin: unknown, startTime: string) {
  return enrichRecordingFromCalendar(
    admin,
    {
      id: "rec-1",
      tenant_id: "ten-1",
      meeting_id: "bot-1",
      meeting_topic: "Zoom — לילו",
      source: "meeting_bot",
      start_time: startTime,
      duration: 39,
    },
    { context: { events: [DAILY], clients: [] } },
  );
}

Deno.test(
  "a bot recording of another Zoom meeting does not take the next event's name",
  async () => {
    const { admin, log } = world("https://us06web.zoom.us/j/222222222?pwd=y");
    assertStrictEquals(await enrich(admin, "2026-12-23T06:58:56Z"), null);
    assertEquals(log, [
      'meeting_bot_sessions.select("external_bot_id, meeting_url").eq("tenant_id","ten-1").in("external_bot_id",["bot-1"])',
    ]);
  },
);

Deno.test(
  "the event's own link matches even when it started early",
  async () => {
    const { admin } = world("https://zoom.us/j/111111111");
    const match = await enrich(admin, "2026-12-23T06:58:56Z");
    assertStrictEquals(match?.eventId, "daily");
  },
);

Deno.test("another link matches when both started together", async () => {
  const { admin } = world("https://us06web.zoom.us/j/222222222");
  const match = await enrich(admin, "2026-12-23T07:29:00Z");
  assertStrictEquals(match?.eventId, "daily");
});

Deno.test(
  "an unreadable or missing bot link keeps the time match",
  async () => {
    for (const { admin } of [world(null), world(null, { message: "down" })]) {
      const match = await enrich(admin, "2026-12-23T06:58:56Z");
      assertStrictEquals(match?.eventId, "daily");
    }
  },
);
