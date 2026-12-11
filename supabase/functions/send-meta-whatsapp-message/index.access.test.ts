// Characterization of send-meta-whatsapp-message's access checks: tenant
// membership, the client send guard, staging safe mode, and who may use the
// line. Each response and every request is pinned in a snapshot.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import {
  CLIENT,
  contactRow,
  metaLine,
  OTHER_TENANT,
  OWNER,
  send,
  SERVICE_KEY,
  SIGNED_IN,
  superAdmin,
  TENANT,
  USER,
  userSend,
} from "./recorded.test-fixture.ts";
import {
  rest,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

/** The resolver sees the client's number. */
const CLIENT_RECIPIENT = rest("POST", "rpc/resolve_send_recipient", [
  {
    recipient_kind: "client",
    client_ids: [CLIENT],
    lead_id: null,
    group_id: null,
    ambiguous: false,
    sender_staff: false,
  },
]);

Deno.test("send-meta-whatsapp-message tenant access", async (t) => {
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

  await t.step("does not check a user's send to a client", async () => {
    await assertSnapshot(
      t,
      await send(userSend(contactRow("clients"), CLIENT_RECIPIENT), {
        body: { clientId: CLIENT, message: "x", sendKind: "staff_alert" },
      }),
    );
  });

  await t.step("refuses a service staff alert to a client", async () => {
    await assertSnapshot(
      t,
      await send(userSend(contactRow("clients"), CLIENT_RECIPIENT), {
        auth: `Bearer ${SERVICE_KEY}`,
        body: {
          clientId: CLIENT,
          senderUserId: USER,
          message: "x",
          sendKind: "staff_alert",
        },
      }),
    );
  });

  await t.step("blocks a number outside the staging allowlist", async () => {
    Deno.env.set("APP_ENV", "staging");
    Deno.env.set("STAGING_SAFE_MODE", "true");
    Deno.env.set("STAGING_ALLOWED_PHONE_NUMBERS", "972500000000");
    try {
      await assertSnapshot(t, await send(userSend()));
    } finally {
      Deno.env.delete("APP_ENV");
      Deno.env.delete("STAGING_SAFE_MODE");
      Deno.env.delete("STAGING_ALLOWED_PHONE_NUMBERS");
    }
  });
});

Deno.test("send-meta-whatsapp-message line access", async (t) => {
  await t.step("answers a tenant with no line", async () => {
    await assertSnapshot(
      t,
      await send(userSend(rest("GET", "tenant_integrations", []))),
    );
  });

  await t.step("answers a failed line lookup with 500", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(
          rest(
            "GET",
            "tenant_integrations",
            new Status(500, { message: "down" }),
          ),
        ),
      ),
    );
  });

  await t.step("uses a named line shared with the tenant", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(
          metaLine({ tenant_id: OTHER_TENANT, user_id: OWNER }),
          rest("POST", "rpc/tenant_can_use_integration", true),
        ),
        {
          body: {
            tenantId: TENANT,
            phoneNumber: "0501234567",
            message: "שלום",
            integrationId: "line-1",
          },
        },
      ),
    );
  });

  await t.step("refuses a named line not shared with the tenant", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(
          metaLine({ tenant_id: OTHER_TENANT, user_id: OWNER }),
          rest("POST", "rpc/tenant_can_use_integration", false),
        ),
        {
          body: {
            tenantId: TENANT,
            phoneNumber: "0501234567",
            message: "x",
            integrationId: "line-1",
          },
        },
      ),
    );
  });

  await t.step("answers a failed share check with 500", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(
          metaLine({ tenant_id: OTHER_TENANT, user_id: OWNER }),
          rest(
            "POST",
            "rpc/tenant_can_use_integration",
            new Status(500, { message: "x" }),
          ),
        ),
        {
          body: {
            tenantId: TENANT,
            phoneNumber: "0501234567",
            message: "x",
            integrationId: "line-1",
          },
        },
      ),
    );
  });

  await t.step("refuses another user's private line", async () => {
    await assertSnapshot(t, await send(userSend(metaLine({ user_id: OWNER }))));
  });

  await t.step(
    "uses another user's private line with a permission",
    async () => {
      await assertSnapshot(
        t,
        await send(
          userSend(
            metaLine({ user_id: OWNER }),
            rest("GET", "integration_user_permissions", [
              { integration_id: "line-1" },
            ]),
          ),
        ),
      );
    },
  );

  await t.step("uses another user's org line", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(metaLine({ user_id: OWNER, connection_visibility: "org" })),
      ),
    );
  });

  await t.step("treats a line with no visibility as private", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(metaLine({ user_id: OWNER, connection_visibility: null })),
      ),
    );
  });

  await t.step("lets a super admin use another user's line", async () => {
    await assertSnapshot(
      t,
      await send(userSend(superAdmin(true), metaLine({ user_id: OWNER }))),
    );
  });
  await t.step("lets a super admin use an unshared line", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(
          superAdmin(true),
          metaLine({ tenant_id: OTHER_TENANT, user_id: OWNER }),
          rest("POST", "rpc/tenant_can_use_integration", false),
        ),
        {
          body: {
            tenantId: TENANT,
            phoneNumber: "0501234567",
            message: "x",
            integrationId: "line-1",
          },
        },
      ),
    );
  });
});
