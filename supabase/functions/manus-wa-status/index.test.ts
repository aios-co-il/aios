import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";

import {
  CAMPAIGNER_A,
  LINE_A,
  LINE_B,
  OWNER_A,
  OWNER_B,
  run,
  SUPER,
  TENANT_A,
  TENANT_B,
} from "./index.test-fixture.ts";

Deno.test({
  name: "manus-wa-status records a line's status only for its own tenant",
  // supabase-js starts an unref'd auth refresh timer per client.
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async (t) => {
    await t.step(
      "another org's member, with its own apiKey or without, cannot write status and phone into this org's line",
      async () => {
        const { replies, gateway, settingsWrites } = await run([
          {
            token: OWNER_B,
            body: {
              integrationId: LINE_A,
              instanceId: "attacker-inst",
              apiKey: "attacker-key",
            },
          },
          { token: OWNER_B, body: { integrationId: LINE_A } },
        ]);

        assertEquals(
          replies.map((r) => r.status),
          [403, 403],
        );
        assertEquals(replies[0].body, { error: "Forbidden" });
        assertEquals(gateway, []);
        assertEquals(settingsWrites, []);
      },
    );

    await t.step(
      "an unknown or malformed line id gets the same 403 as another org's line",
      async () => {
        const { replies, settingsWrites } = await run([
          {
            token: OWNER_A,
            body: { integrationId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd" },
          },
          { token: OWNER_A, body: { integrationId: "not-a-uuid" } },
        ]);

        assertEquals(replies, [
          { status: 403, body: { error: "Forbidden" } },
          { status: 403, body: { error: "Forbidden" } },
        ]);
        assertEquals(settingsWrites, []);
      },
    );

    await t.step(
      "an owner and a campaigner of the line's tenant record its status, read with the line's own key",
      async () => {
        const { replies, gateway, settingsWrites } = await run([
          { token: OWNER_A, body: { integrationId: LINE_A } },
          {
            token: CAMPAIGNER_A,
            body: {
              integrationId: LINE_A,
              instanceId: "other-inst",
              apiKey: "other-key",
            },
          },
        ]);

        assertEquals(
          replies.map((r) => r.status),
          [200, 200],
        );
        assertEquals(gateway, [
          { path: "/api/v1/instances/inst-a/status", apiKey: "key-a" },
          { path: "/api/v1/instances/inst-a/status", apiKey: "key-a" },
        ]);
        assertStrictEquals(settingsWrites.length, 2);
        assertEquals(settingsWrites[0], {
          id: `eq.${LINE_A}`,
          tenant: `eq.${TENANT_A}`,
          settings: {
            instance_id: "inst-a",
            status: "connected",
            phone_number: "972500000666",
          },
        });
      },
    );

    await t.step("a super admin records any org's line", async () => {
      const { replies, settingsWrites } = await run([
        { token: SUPER, body: { integrationId: LINE_B } },
      ]);

      assertStrictEquals(replies[0].status, 200);
      assertEquals(
        settingsWrites.map((w) => [w.id, w.tenant]),
        [[`eq.${LINE_B}`, `eq.${TENANT_B}`]],
      );
    });

    await t.step(
      "a status probe with the caller's own instance and key, and no line, writes nothing",
      async () => {
        const { replies, gateway, settingsWrites } = await run([
          {
            token: OWNER_B,
            body: { instanceId: "own-inst", apiKey: "own-key" },
          },
        ]);

        assertStrictEquals(replies[0].status, 200);
        assertEquals(gateway, [
          { path: "/api/v1/instances/own-inst/status", apiKey: "own-key" },
        ]);
        assertEquals(settingsWrites, []);
      },
    );
  },
});
