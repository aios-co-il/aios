import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";

import {
  ALLOWED_PHONE,
  MEMBER,
  OUTSIDER,
  OWN_GATEWAY,
  run,
  TENANT,
} from "./index.test-fixture.ts";
import { ANON_KEY, SERVICE_KEY } from "./test-fixtures.ts";

/** A send_message body from Carmen's line. */
const send = (phone = ALLOWED_PHONE) => ({
  action: "send_message",
  integrationId: "manus-1",
  phone,
  message: "שלום",
});

Deno.test({
  name: "manage-manus-wa index",
  // supabase-js starts an unref'd auth refresh timer per client.
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async (t) => {
    await t.step(
      "the anon key gets 401 on every action, before any read or send",
      async () => {
        const actions = [
          "create_instance",
          "get_qr_link",
          "get_status",
          "sync_groups",
        ];
        const { replies, http } = await run([
          ...actions.map((action) => ({ token: ANON_KEY, body: { action } })),
          { token: ANON_KEY, body: send() },
        ]);
        assertEquals(
          replies.map((r) => r.status),
          [401, 401, 401, 401, 401],
        );
        assertStrictEquals(http.calls.length, 0);
      },
    );

    await t.step(
      "send_message: a user outside the line's tenant gets 403 and nothing is sent; a member's send goes out",
      async () => {
        const { replies, gateway } = await run([
          { token: OUTSIDER, body: send() },
          { token: MEMBER, body: send() },
        ]);
        assertEquals(replies[0], { status: 403, body: { error: "Forbidden" } });
        assertStrictEquals(replies[1].status, 200);
        assertStrictEquals(gateway.length, 1);
        assertStrictEquals(
          gateway[0].url.pathname,
          "/api/v1/instances/inst-1/send/text",
        );
        assertEquals(gateway[0].body, { to: ALLOWED_PHONE, body: "שלום" });
      },
    );

    await t.step(
      "send_message to a group id sends to the group, not to a phone made of its digits",
      async () => {
        const group = "120363413246972906@g.us";
        const { replies, gateway } = await run(
          [{ token: MEMBER, body: send(group) }],
          {},
          { APP_ENV: "production" },
        );
        assertStrictEquals(replies[0].status, 200);
        assertStrictEquals(replies[0].body.sentTo, group);
        assertEquals(gateway[0].body, { to: group, body: "שלום" });
      },
    );

    await t.step(
      "a line on its own gateway sends and reads status there, not on Manus, and gets no Manus QR",
      async () => {
        const { replies, gateway, http } = await run(
          [
            {
              token: SERVICE_KEY,
              body: { ...send(), integrationId: "gateway-1" },
            },
            {
              token: SERVICE_KEY,
              body: { action: "get_status", integrationId: "gateway-1" },
            },
            {
              token: SERVICE_KEY,
              body: { action: "get_qr_link", integrationId: "gateway-1" },
            },
          ],
          {},
          { MANUS_GATEWAY_WORKER_SECRET: "worker-secret" },
        );

        assertEquals(
          replies.map((r) => r.status),
          [200, 200, 409],
        );
        assertStrictEquals(gateway.length, 0);
        const own = http.calls.filter((c) => c.url.origin === OWN_GATEWAY);
        assertEquals(
          own.map((c) => c.url.pathname),
          [
            "/api/v1/instances/inst-2/send/text",
            "/api/v1/instances/inst-2/status",
          ],
        );
      },
    );

    await t.step(
      "a gateway line reads status on its gateway even when MANUS_GATEWAY_URL names that gateway",
      async () => {
        const { replies, http } = await run(
          [
            {
              token: SERVICE_KEY,
              body: { action: "get_status", integrationId: "gateway-1" },
            },
          ],
          {},
          { MANUS_GATEWAY_URL: OWN_GATEWAY },
        );

        assertStrictEquals(replies[0].status, 200);
        const own = http.calls.filter((c) => c.url.origin === OWN_GATEWAY);
        assertEquals(
          own.map((c) => c.url.pathname),
          ["/api/v1/instances/inst-2/status"],
        );
      },
    );

    await t.step(
      "send_message: the Staging guard refuses a phone off the allowlist",
      async () => {
        const { replies, gateway } = await run([
          { token: SERVICE_KEY, body: send("0509999999") },
        ]);
        assertStrictEquals(replies[0].status, 403);
        assertStrictEquals(
          replies[0].body.error,
          "blocked_by_staging_safe_mode",
        );
        assertStrictEquals(gateway.length, 0);
      },
    );

    await t.step(
      "a failed integration lookup is a 500, not 'Integration not found'",
      async () => {
        const { replies, gateway } = await run(
          [{ token: MEMBER, body: send() }],
          { tenant_integrations: "permission denied for table" },
        );
        assertEquals(replies[0], {
          status: 500,
          body: { error: "Internal error" },
        });
        assertStrictEquals(gateway.length, 0);
      },
    );

    await t.step(
      "create_instance registers the webhook on PUBLIC_API_URL, not SUPABASE_URL",
      async () => {
        const { gateway } = await run(
          [
            {
              token: SERVICE_KEY,
              body: {
                action: "create_instance",
                tenantId: TENANT,
                displayName: "Carmen",
              },
            },
          ],
          {},
          {
            MANUS_GATEWAY_WORKER_SECRET: "worker-secret",
            PUBLIC_API_URL: "https://api.aios.co.il",
          },
        );

        assertStrictEquals(gateway.length, 1);
        assertStrictEquals(gateway[0].url.pathname, "/api/admin/instances");
        assertStrictEquals(
          (gateway[0].body as { webhookUrl: string }).webhookUrl,
          "https://api.aios.co.il/functions/v1/manus-wa-webhook",
        );
        assertStrictEquals(
          (gateway[0].body as { tenantId: string }).tenantId,
          TENANT,
        );
      },
    );
  },
});
