import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";

import {
  CAMPAIGNER,
  OWN_GATEWAY,
  OWNER,
  OWNER_B,
  run,
  TENANT,
} from "./index.test-fixture.ts";
import { SERVICE_KEY } from "./test-fixtures.ts";

const ENV = {
  WA_GATEWAY_URL: `${OWN_GATEWAY}/`,
  PUBLIC_API_URL: "https://api.aios.co.il",
};
const CREATE = {
  action: "create_instance",
  tenantId: TENANT,
  displayName: "לקוח חדש",
};
const LINK = { action: "get_qr_link", integrationId: "gateway-1" };

/** The SQL functions' answers, recording what they were asked. */
function database(scan: unknown) {
  const asked: Array<Record<string, unknown>> = [];
  return {
    asked,
    rpc: {
      wa_gateway_open_line: (args: Record<string, unknown>) => {
        asked.push(args);
        return {
          integration_id: "line-9",
          instance_id: "inst-9",
          existing: false,
        };
      },
      wa_gateway_line_scan_token: (args: Record<string, unknown>) => {
        asked.push(args);
        return scan;
      },
    },
  };
}

Deno.test({
  name: "manage-manus-wa lines on the AIOS gateway",
  // supabase-js starts an unref'd auth refresh timer per client.
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async (t) => {
    await t.step(
      "create_instance opens the line in the tenant on this environment's gateway, not on Manus",
      async () => {
        const db = database(null);
        const { replies, gateway } = await run(
          [{ token: SERVICE_KEY, body: CREATE }],
          {},
          ENV,
          db.rpc,
        );

        assertStrictEquals(replies[0].status, 200);
        assertStrictEquals(replies[0].body.integrationId, "line-9");
        assertEquals(db.asked, [
          {
            p_tenant_id: TENANT,
            p_name: "לקוח חדש",
            p_webhook_url:
              "https://api.aios.co.il/functions/v1/manus-wa-webhook",
            p_gateway_url: OWN_GATEWAY,
            p_country_code: "972",
          },
        ]);
        assertStrictEquals(gateway.length, 0);
      },
    );

    await t.step(
      "without a usable WA_GATEWAY_URL no line is opened",
      async () => {
        for (const url of ["", "https://evil.example.com"]) {
          const db = database(null);
          const { replies } = await run(
            [{ token: SERVICE_KEY, body: CREATE }],
            {},
            { ...ENV, WA_GATEWAY_URL: url },
            db.rpc,
          );
          assertStrictEquals(replies[0].status, 503);
          assertEquals(db.asked, []);
        }
      },
    );

    await t.step(
      "get_qr_link gives the line's own org a link on the gateway",
      async () => {
        const db = database({
          result: "token",
          token: "abc",
          expires_at: "2026-12-31T15:00:00Z",
        });
        const { replies, gateway } = await run(
          [{ token: OWNER, body: LINK }],
          {},
          ENV,
          db.rpc,
        );

        assertStrictEquals(replies[0].status, 200);
        assertStrictEquals(replies[0].body.qrUrl, `${OWN_GATEWAY}/qr/abc`);
        assertEquals(db.asked, [
          {
            p_tenant_id: TENANT,
            p_integration_id: "gateway-1",
            p_ttl_hours: 24,
          },
        ]);
        assertStrictEquals(gateway.length, 0);
      },
    );

    await t.step(
      "another org's owner and a member without an admin role get no link",
      async () => {
        const db = database({ result: "token", token: "abc" });
        const { replies } = await run(
          [
            { token: OWNER_B, body: LINK },
            { token: CAMPAIGNER, body: LINK },
          ],
          {},
          ENV,
          db.rpc,
        );
        assertEquals(
          replies.map((r) => r.status),
          [403, 403],
        );
        assertEquals(db.asked, []);
      },
    );

    await t.step(
      "a connected line answers so, and a line with no number is refused",
      async () => {
        const connected = await run(
          [{ token: SERVICE_KEY, body: LINK }],
          {},
          ENV,
          database({ result: "connected", phone_number: "972500000001" }).rpc,
        );
        assertStrictEquals(connected.replies[0].body.alreadyConnected, true);
        assertStrictEquals(connected.replies[0].body.qrUrl, undefined);

        const missing = await run(
          [{ token: SERVICE_KEY, body: LINK }],
          {},
          ENV,
          database({ result: "no_number" }).rpc,
        );
        assertStrictEquals(missing.replies[0].status, 409);
      },
    );
  },
});
