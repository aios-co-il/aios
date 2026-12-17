import { assertEquals } from "jsr:@std/assert@1";

import { BARE_A, GREEN_A, LINE_A, OWNER_A, run } from "./index.test-fixture.ts";

Deno.test({
  name: "manus-wa-status reads only a Manus line, with its own instance, and hides database errors",
  // supabase-js starts an unref'd auth refresh timer per client.
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async (t) => {
    await t.step(
      "a Manus line without an instance is not read with the body's instance",
      async () => {
        const { replies, gateway, settingsWrites } = await run([
          {
            token: OWNER_A,
            body: { integrationId: BARE_A, instanceId: "inst-b" },
          },
        ]);

        assertEquals(replies[0], {
          status: 400,
          body: { error: "Missing instanceId or apiKey" },
        });
        assertEquals(gateway, []);
        assertEquals(settingsWrites, []);
      },
    );

    await t.step(
      "a Green API line of the caller's own tenant gets the same 403",
      async () => {
        const { replies, gateway } = await run([
          { token: OWNER_A, body: { integrationId: GREEN_A } },
        ]);

        assertEquals(replies[0], { status: 403, body: { error: "Forbidden" } });
        assertEquals(gateway, []);
      },
    );

    await t.step(
      "a failed line lookup or settings write is a 500 without the database's error text",
      async () => {
        const lookup = await run(
          [{ token: OWNER_A, body: { integrationId: LINE_A } }],
          { failing: { tenant_integrations: "relation is locked" } },
        );
        const write = await run(
          [{ token: OWNER_A, body: { integrationId: LINE_A } }],
          { failWrites: true },
        );

        assertEquals(
          [lookup.replies[0], write.replies[0]],
          [
            { status: 500, body: { error: "Internal error" } },
            { status: 500, body: { error: "Internal error" } },
          ],
        );
      },
    );
  },
});
