// Characterization of send-green-api-file's request checks and tenant
// lookup: who may call, which uploads it refuses, and how it finds the
// tenant. Each response and every request is pinned in a snapshot.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import {
  CLIENT,
  GROUP,
  LEAD,
  OTHER_TENANT,
  send,
  SIGNED_IN,
  TENANT,
  userSend,
} from "./recorded.test-fixture.ts";
import {
  external,
  rest,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

Deno.test("send-green-api-file request checks", async (t) => {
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

  await t.step("refuses an upload without a file", async () => {
    await assertSnapshot(t, await send([SIGNED_IN], { file: null }));
  });

  await t.step("refuses an empty file", async () => {
    await assertSnapshot(
      t,
      await send([SIGNED_IN], {
        file: { bytes: "", name: "e.pdf", type: "application/pdf" },
      }),
    );
  });

  await t.step("names a file without name or type", async () => {
    await assertSnapshot(t, await send(userSend(), { file: { bytes: "RAW" } }));
  });
});

Deno.test("send-green-api-file tenant lookup", async (t) => {
  await t.step("takes the tenant from a client", async () => {
    await assertSnapshot(
      t,
      await send(userSend(rest("GET", "clients", [{ tenant_id: TENANT }])), {
        fields: { clientId: CLIENT, phoneNumber: "0501234567" },
      }),
    );
  });

  await t.step("takes the tenant from a lead", async () => {
    await assertSnapshot(
      t,
      await send(userSend(rest("GET", "leads", [{ tenant_id: TENANT }])), {
        fields: { leadId: LEAD, phoneNumber: "0501234567" },
      }),
    );
  });

  await t.step("takes the tenant and chat from a group", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(
          rest("GET", "whatsapp_groups", [
            { tenant_id: TENANT, group_chat_id: "120363@g.us" },
          ]),
        ),
        { fields: { groupId: GROUP } },
      ),
    );
  });

  await t.step("reads a group within the client's tenant", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(
          rest("GET", "clients", [{ tenant_id: TENANT }]),
          rest("GET", "whatsapp_groups", [
            { tenant_id: OTHER_TENANT, group_chat_id: "120363@g.us" },
          ]),
        ),
        { fields: { clientId: CLIENT, groupId: GROUP } },
      ),
    );
  });

  await t.step("reads the group chat when the tenant is given", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(
          rest("GET", "whatsapp_groups", [
            { tenant_id: TENANT, group_chat_id: "120363@g.us" },
          ]),
        ),
        { fields: { tenantId: TENANT, groupId: GROUP } },
      ),
    );
  });

  await t.step("falls back to the user's active tenant", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(rest("GET", "user_active_tenant", [{ tenant_id: TENANT }])),
        { fields: { phoneNumber: "0501234567" } },
      ),
    );
  });

  await t.step("answers 404 when no tenant is found", async () => {
    await assertSnapshot(
      t,
      await send([SIGNED_IN], { fields: { clientId: CLIENT } }),
    );
  });
});
