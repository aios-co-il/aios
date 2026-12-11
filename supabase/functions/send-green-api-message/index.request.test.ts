// Characterization of send-green-api-message's request checks and tenant
// lookup: who may call, which bodies it refuses, and how it finds the tenant.
// Each response and every request is pinned in a snapshot.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import {
  CLIENT,
  contactInTenant,
  GROUP,
  LEAD,
  MEMBER,
  OTHER_TENANT,
  send,
  SERVICE_KEY,
  SIGNED_IN,
  superAdmin,
  TENANT,
  tenantOf,
  USER,
  userSend,
} from "./recorded.test-fixture.ts";
import {
  external,
  rest,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

Deno.test("send-green-api-message request checks", async (t) => {
  await t.step("answers the preflight", async () => {
    await assertSnapshot(t, await send([], { method: "OPTIONS" }));
  });

  await t.step("refuses a request without a token", async () => {
    await assertSnapshot(t, await send([], { auth: null }));
  });

  await t.step("refuses a token the auth server rejects", async () => {
    await assertSnapshot(
      t,
      await send([external("/auth/v1/user", new Status(401, { msg: "bad" }))]),
    );
  });

  await t.step("refuses a service call without a sender", async () => {
    await assertSnapshot(
      t,
      await send([], {
        auth: `Bearer ${SERVICE_KEY}`,
        body: { tenantId: TENANT, phoneNumber: "0501234567", message: "x" },
      }),
    );
  });

  await t.step("refuses a body without a message", async () => {
    await assertSnapshot(
      t,
      await send([SIGNED_IN], { body: { tenantId: TENANT, phoneNumber: "1" } }),
    );
  });

  await t.step("answers a body that is not JSON with 500", async () => {
    // The parser's message varies by runtime, so only the status is pinned.
    const run = await send([SIGNED_IN], { body: "not json" });
    await assertSnapshot(t, { status: run.status, calls: run.calls });
  });
});

Deno.test("send-green-api-message tenant lookup", async (t) => {
  await t.step("takes the tenant from a client", async () => {
    await assertSnapshot(
      t,
      await send(userSend(tenantOf("clients", { tenant_id: TENANT })), {
        body: { clientId: CLIENT, phoneNumber: "0501234567", message: "שלום" },
      }),
    );
  });

  await t.step("takes the tenant from a lead", async () => {
    await assertSnapshot(
      t,
      await send(userSend(tenantOf("leads", { tenant_id: TENANT })), {
        body: { leadId: LEAD, phoneNumber: "0501234567", message: "שלום" },
      }),
    );
  });

  await t.step("takes the tenant and chat from a group", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(
          tenantOf("whatsapp_groups", {
            tenant_id: TENANT,
            group_chat_id: "120363@g.us",
          }),
        ),
        { body: { groupId: GROUP, message: "שלום" } },
      ),
    );
  });

  await t.step("reads only the chat of a group with a tenant", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(tenantOf("whatsapp_groups", { group_chat_id: "120363@g.us" })),
        { body: { tenantId: TENANT, groupId: GROUP, message: "שלום" } },
      ),
    );
  });

  await t.step("falls back to the user's active tenant", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(rest("GET", "user_active_tenant", [{ tenant_id: TENANT }])),
        { body: { phoneNumber: "0501234567", message: "שלום" } },
      ),
    );
  });

  await t.step("refuses a user outside the tenant", async () => {
    await assertSnapshot(
      t,
      await send([
        SIGNED_IN,
        rest("GET", "tenant_users", []),
        superAdmin(false),
      ]),
    );
  });

  await t.step("lets a super admin outside the tenant send", async () => {
    await assertSnapshot(
      t,
      await send(userSend(rest("GET", "tenant_users", []), superAdmin(true))),
    );
  });

  await t.step("answers a super admin with no tenant", async () => {
    await assertSnapshot(
      t,
      await send([SIGNED_IN, superAdmin(true)], {
        body: { phoneNumber: "0501234567", message: "x" },
      }),
    );
  });

  await t.step("refuses a client of another tenant", async () => {
    await assertSnapshot(
      t,
      await send(userSend(contactInTenant("clients", false)), {
        body: {
          tenantId: TENANT,
          clientId: CLIENT,
          phoneNumber: "0501234567",
          message: "x",
        },
      }),
    );
  });

  await t.step("refuses a lead of another tenant", async () => {
    await assertSnapshot(
      t,
      await send(userSend(contactInTenant("leads", false)), {
        body: {
          tenantId: OTHER_TENANT,
          leadId: LEAD,
          phoneNumber: "0501234567",
          message: "x",
        },
      }),
    );
  });

  await t.step(
    "reads a service call's group with the service key",
    async () => {
      await assertSnapshot(
        t,
        await send(
          userSend(
            tenantOf("whatsapp_groups", {
              tenant_id: TENANT,
              group_chat_id: "120363@g.us",
            }),
          ),
          {
            auth: `Bearer ${SERVICE_KEY}`,
            body: {
              groupId: GROUP,
              senderUserId: USER,
              message: "שלום",
              sendKind: "staff_alert",
            },
          },
        ),
      );
    },
  );

  await t.step("sends a member's text with no contact", async () => {
    await assertSnapshot(t, await send([MEMBER, ...userSend()]));
  });
});
