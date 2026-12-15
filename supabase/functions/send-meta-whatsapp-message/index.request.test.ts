// Characterization of send-meta-whatsapp-message's request checks and contact
// lookup: who may call, which bodies it refuses, and how it finds the tenant
// and phone. Each response and every request is pinned in a snapshot.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import {
  CLIENT,
  contactRow,
  LEAD,
  OTHER_TENANT,
  send,
  SERVICE_KEY,
  SIGNED_IN,
  TENANT,
  USER,
  userSend,
} from "./recorded.test-fixture.ts";
import {
  Status,
  external,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

Deno.test("send-meta-whatsapp-message request checks", async (t) => {
  await t.step("answers the preflight", async () => {
    await assertSnapshot(t, await send([], { method: "OPTIONS" }));
  });

  await t.step("refuses a GET", async () => {
    await assertSnapshot(t, await send([], { method: "GET" }));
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

  await t.step("refuses a client and a lead without a phone", async () => {
    await assertSnapshot(
      t,
      await send([SIGNED_IN], {
        body: { clientId: CLIENT, leadId: LEAD, message: "x" },
      }),
    );
  });

  await t.step("refuses a group", async () => {
    await assertSnapshot(
      t,
      await send([SIGNED_IN], { body: { groupId: "g@g.us", message: "x" } }),
    );
  });

  await t.step("refuses a service call without a sender", async () => {
    await assertSnapshot(
      t,
      await send([], {
        auth: `Bearer ${SERVICE_KEY}`,
        body: { phoneNumber: "0501234567", message: "x" },
      }),
    );
  });

  await t.step("refuses a body with neither text nor template", async () => {
    await assertSnapshot(
      t,
      await send([SIGNED_IN], { body: { phoneNumber: "0501234567" } }),
    );
  });

  await t.step("treats a body that is not JSON as empty", async () => {
    await assertSnapshot(t, await send([SIGNED_IN], { body: "not json" }));
  });
});

Deno.test("send-meta-whatsapp-message contact lookup", async (t) => {
  await t.step(
    "sends to a client's phone through the user's view",
    async () => {
      await assertSnapshot(
        t,
        await send(userSend(contactRow("clients")), {
          body: { clientId: CLIENT, message: "שלום" },
        }),
      );
    },
  );

  await t.step("keeps a phone given with a client", async () => {
    await assertSnapshot(
      t,
      await send(userSend(contactRow("clients")), {
        body: {
          clientId: CLIENT,
          leadId: LEAD,
          phoneNumber: "00972501112222",
          message: "שלום",
        },
      }),
    );
  });

  await t.step("answers a missing client", async () => {
    await assertSnapshot(
      t,
      await send([SIGNED_IN, contactRow("clients", null)], {
        body: { clientId: CLIENT, message: "x" },
      }),
    );
  });

  await t.step("refuses a client of another tenant", async () => {
    await assertSnapshot(
      t,
      await send([SIGNED_IN, contactRow("clients", OTHER_TENANT)], {
        body: { clientId: CLIENT, tenantId: TENANT, message: "x" },
      }),
    );
  });

  await t.step("sends to a lead's phone", async () => {
    await assertSnapshot(
      t,
      await send(userSend(contactRow("leads")), {
        body: { leadId: LEAD, message: "שלום" },
      }),
    );
  });

  await t.step("answers a missing lead", async () => {
    await assertSnapshot(
      t,
      await send([SIGNED_IN, contactRow("leads", null)], {
        body: { leadId: LEAD, message: "x" },
      }),
    );
  });

  await t.step("refuses a lead of another tenant", async () => {
    await assertSnapshot(
      t,
      await send([SIGNED_IN, contactRow("leads", OTHER_TENANT)], {
        body: { leadId: LEAD, tenantId: TENANT, message: "x" },
      }),
    );
  });

  await t.step("answers a phone with no tenant", async () => {
    await assertSnapshot(
      t,
      await send([SIGNED_IN], {
        body: { phoneNumber: "0501234567", message: "x" },
      }),
    );
  });

  await t.step("answers a client without a phone", async () => {
    await assertSnapshot(
      t,
      await send([SIGNED_IN, contactRow("clients", TENANT, null)], {
        body: { clientId: CLIENT, message: "x" },
      }),
    );
  });

  await t.step(
    "reads a service call's client with the service key",
    async () => {
      await assertSnapshot(
        t,
        await send(userSend(contactRow("clients")), {
          auth: `Bearer ${SERVICE_KEY}`,
          body: {
            clientId: CLIENT,
            senderUserId: USER,
            message: "שלום",
            sendKind: "staff_alert",
          },
        }),
      );
    },
  );
});
