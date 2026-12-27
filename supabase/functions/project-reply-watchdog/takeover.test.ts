import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { type TakeOverSends, takeOver } from "./takeover.ts";
import type { UnansweredRequest } from "./claim.ts";
import { fakeDb, scopedTo } from "./fake-db.test-fixture.ts";

const REQUEST: UnansweredRequest = {
  id: "req-1",
  tenant_id: "t-1",
  route_id: "r-1",
  reply_whatsapp: {
    surface: "whatsapp",
    tenant_id: "t-1",
    automation_id: null,
    connection_user_id: "u-1",
    chat_id: "972500000000@c.us",
    phone_number: "972500000000",
    is_group: false,
  },
  watch: { text: "מה המצב?", integration_id: "i-1" },
};

const NOW = Date.parse("2026-12-22T11:20:04.034Z");

/** A run in which no owner was told yet. */
function newRun() {
  return { now: NOW, alerted: new Set<string>() };
}

const ROUTE = { id: "r-1", tenant_id: "t-1", label: "לילו", engine: "claude" };

/** Sends that record what they did; Grok takes the message unless told otherwise. */
function sends(grokTakes = true) {
  const told: Array<string> = [];
  const grok: Array<string> = [];
  const fake: TakeOverSends = {
    toGrok: (_sb, _request, route, _target, watch) => {
      grok.push(`${route.id}:${watch.text}`);
      return Promise.resolve(grokTakes);
    },
    tell: (_sb, _target, text) => {
      told.push(text);
      return Promise.resolve(true);
    },
  };
  return { fake, told, grok };
}

Deno.test("takeOver", async (t) => {
  await t.step("sends to Grok and tells the owner once per run", async () => {
    const { sb, calls } = fakeDb({
      carmen_project_routes: [{ data: ROUTE }, { data: ROUTE }],
      carmen_project_requests: [{ count: 0 }],
    });
    const { fake, told, grok } = sends();
    const run = { now: NOW, alerted: new Set<string>() };
    assertEquals(await takeOver(sb, REQUEST, run, fake), "grok");
    assertEquals(
      await takeOver(sb, { ...REQUEST, id: "req-2" }, run, fake),
      "grok",
    );
    assertEquals(grok, ["r-1:מה המצב?", "r-1:מה המצב?"]);
    assertEquals(told.length, 1);
    assertStringIncludes(told[0], "אין תשובה מ-לילו כבר 10 דקות");
    assertEquals(scopedTo(calls[0], "t-1"), true);
  });

  await t.step(
    "stays quiet when an earlier run already told the owner",
    async () => {
      const { sb } = fakeDb({
        carmen_project_routes: [{ data: ROUTE }],
        carmen_project_requests: [{ count: 1 }],
      });
      const { fake, told } = sends();
      assertEquals(await takeOver(sb, REQUEST, newRun(), fake), "grok");
      assertEquals(told, []);
    },
  );

  await t.step("tells the chat when Grok cannot take the message", async () => {
    const { sb } = fakeDb({ carmen_project_routes: [{ data: ROUTE }] });
    const { fake, told } = sends(false);
    assertEquals(await takeOver(sb, REQUEST, newRun(), fake), "grok_failed");
    assertStringIncludes(told[0], "וגם גרוק לא קיבל");
    assertStringIncludes(told[0], "מה המצב?");
  });

  await t.step(
    "leaves a route that left Claude, or a request without text",
    async () => {
      for (const [route, request] of [
        [{ ...ROUTE, engine: "grok" }, REQUEST],
        [ROUTE, { ...REQUEST, watch: null }],
        [null, REQUEST],
      ] as const) {
        const { sb } = fakeDb({ carmen_project_routes: [{ data: route }] });
        const { fake, told, grok } = sends();
        assertEquals(await takeOver(sb, request, newRun(), fake), "skipped");
        assertEquals([told, grok], [[], []]);
      }
    },
  );
});
