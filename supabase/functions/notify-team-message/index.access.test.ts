// notify-team-message sends only for a member of the channel's own tenant
// (or a super admin): a foreign tenantId or a non-member never reaches the
// tenant's Green API line.
import { assertEquals } from "jsr:@std/assert@1";
import {
  callServedHandler,
  loadServedHandler,
} from "../_shared/client-send/served-handler.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER_TENANT = "22222222-2222-4222-8222-222222222222";
const USER = "33333333-3333-4333-8333-333333333333";
const CHANNEL = "66666666-6666-4666-8666-666666666666";

const handler = await loadServedHandler(new URL("./index.ts", import.meta.url));

/** Routes for a channel of TENANT with one member who has a phone. */
function routes(extra: Record<string, unknown>): Record<string, unknown> {
  return {
    "GET /auth/v1/user": { id: USER, aud: "authenticated" },
    "GET /team_channels": [
      { tenant_id: TENANT, notification_group_link: null },
    ],
    "GET /team_channel_members": [
      { user_id: "44444444-4444-4444-8444-444444444444", notify_enabled: true },
    ],
    "GET /profiles": [
      {
        id: "44444444-4444-4444-8444-444444444444",
        full_name: "רון",
        phone: "0501234567",
      },
    ],
    "GET /tenant_integrations": [
      { api_key: "tok", settings: { instance_id: "111" } },
    ],
    "POST /rpc/is_super_admin": false,
    ...extra,
  };
}

/** Posts a notice for `tenantId` and answers status and provider sends. */
async function notify(tenantId: string, extra: Record<string, unknown>) {
  const request = new Request("http://fn.test/notify-team-message", {
    method: "POST",
    headers: {
      Authorization: "Bearer user-jwt",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ channelId: CHANNEL, tenantId, messageContent: "x" }),
  });
  const { response, provider } = await callServedHandler(
    handler,
    request,
    routes(extra),
    { idMessage: "g-1" },
  );
  return { status: response.status, sends: provider.length };
}

Deno.test("a member of the channel's tenant notifies it", async () => {
  const run = await notify(TENANT, {
    "GET /tenant_users": [{ user_id: USER }],
  });
  assertEquals(run, { status: 200, sends: 1 });
});

Deno.test("a super admin outside the tenant notifies it", async () => {
  const run = await notify(TENANT, { "POST /rpc/is_super_admin": true });
  assertEquals(run, { status: 200, sends: 1 });
});

Deno.test("a non-member is refused before any send", async () => {
  const run = await notify(TENANT, {});
  assertEquals(run, { status: 403, sends: 0 });
});

Deno.test("another tenant's id is refused, even for its member", async () => {
  const run = await notify(OTHER_TENANT, {
    "GET /tenant_users": [{ user_id: USER }],
  });
  assertEquals(run, { status: 403, sends: 0 });
});

Deno.test("an unknown channel is refused", async () => {
  const run = await notify(TENANT, {
    "GET /team_channels": [],
    "GET /tenant_users": [{ user_id: USER }],
  });
  assertEquals(run, { status: 403, sends: 0 });
});
