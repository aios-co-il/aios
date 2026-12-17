import { assert, assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import {
  engineLine,
  parseEngineCommand,
  routeEngine,
  sendToEngine,
} from "./engine.ts";
import { routePrivateToProject } from "./private.ts";
import { CTO, fakeDb, inbound, message } from "./private.test-fixture.ts";

Deno.test("parseEngineCommand", async (t) => {
  await t.step("reads a switch in Hebrew or English", () => {
    assertEquals(parseEngineCommand("עבור לקורסר"), {
      kind: "switch",
      engine: "cursor",
    });
    assertEquals(parseEngineCommand(" תעבור ל-קרסר!"), {
      kind: "switch",
      engine: "cursor",
    });
    assertEquals(parseEngineCommand("עבור לקלוד"), {
      kind: "switch",
      engine: "claude",
    });
    assertEquals(parseEngineCommand("switch to Grok"), {
      kind: "switch",
      engine: "grok",
    });
  });

  await t.step("reads the question", () => {
    assertEquals(parseEngineCommand("על מה אני עובד?"), { kind: "ask" });
  });

  await t.step("leaves any other message alone", () => {
    for (const text of [
      "עבור לקורסר ותבדוק את ה-CI",
      "עבור לדף הבית",
      "קרסר תבדוק",
      "CTO עבור לקורסר",
    ]) {
      assertStrictEquals(parseEngineCommand(text), null);
    }
  });
});

Deno.test("routeEngine reads an unknown value as Claude", () => {
  assertStrictEquals(routeEngine({ engine: "cursor" }), "cursor");
  assertStrictEquals(routeEngine({ engine: "gpt" }), "claude");
});

Deno.test("engineLine says where the messages go", () => {
  assert(engineLine("cursor", true).includes("Cursor"));
  assert(engineLine("claude", false).includes("Claude"));
});

Deno.test("sendToEngine keeps the project's messages", async (t) => {
  await t.step("on a route that runs on Claude", async () => {
    const { db } = fakeDb([CTO]);
    const routed = await sendToEngine(
      db,
      message("CTO תבדוק"),
      { route: CTO, content: "תבדוק" },
      null,
    );
    assertStrictEquals(routed, null);
  });

  await t.step("with a picture, on any engine", async () => {
    const { db } = fakeDb([CTO]);
    const routed = await sendToEngine(
      db,
      { ...message("CTO תבדוק"), picture: {} },
      { route: { ...CTO, engine: "cursor" }, content: "תבדוק" },
      null,
    );
    assertStrictEquals(routed, null);
  });
});

Deno.test("routePrivateToProject and the engine switch", async (t) => {
  await t.step("switches the owner's chat routes in the org", async () => {
    const { db, rows, writes } = fakeDb([CTO]);
    const { handle, reactions } = inbound();

    const routed = await routePrivateToProject(db, {
      ...message("עבור לקורסר"),
      inbound: handle,
    });

    assert(routed.handled);
    assertEquals(routed.provider, "engine");
    assert(routed.ack.includes("Cursor"));
    assertEquals(
      rows.filter((entry) => entry.table === "carmen_project_routes"),
      [{ table: "carmen_project_routes", row: { engine: "cursor" } }],
    );
    assertEquals(writes, []);
    assertEquals(reactions.at(-1), "✅");
  });

  await t.step("leaves a phone no route lists to Carmen", async () => {
    const { db, rows } = fakeDb([CTO]);

    const routed = await routePrivateToProject(
      db,
      message("עבור לקורסר", "972509999999"),
    );

    assertEquals(routed, { handled: false });
    assertEquals(rows, []);
  });

  await t.step("answers what the owner works on", async () => {
    const { db } = fakeDb([{ ...CTO, engine: "grok" }]);

    const routed = await routePrivateToProject(db, message("על מה אני עובד?"));

    assert(routed.handled);
    assert(routed.ack.includes("Grok"));
  });
});
