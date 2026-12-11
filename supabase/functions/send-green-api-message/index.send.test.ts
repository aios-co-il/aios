// Characterization of send-green-api-message's line choice and send: which
// line it uses, the chat id it builds, the client send guard, staging safe
// mode, the duplicate-lead lock, Green's errors and the chat history row.
// Each response and every request is pinned in a snapshot.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import {
  CLIENT,
  greenLine,
  GROUP,
  OTHER_TENANT,
  OWNER,
  recipient,
  send,
  SERVICE_KEY,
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

/** A body to a phone in the tenant, with extra fields. */
function to(phoneNumber: string, extra: Record<string, unknown> = {}) {
  return { body: { tenantId: TENANT, phoneNumber, message: "שלום", ...extra } };
}

const NAMED = { integrationId: "line-1" };

Deno.test("send-green-api-message line", async (t) => {
  await t.step("answers a user with no line", async () => {
    await assertSnapshot(
      t,
      await send(userSend(rest("GET", "tenant_integrations", []))),
    );
  });

  await t.step("answers a line without an instance id", async () => {
    await assertSnapshot(t, await send(userSend(greenLine({ settings: {} }))));
  });

  await t.step("answers a line without a token", async () => {
    await assertSnapshot(t, await send(userSend(greenLine({ api_key: null }))));
  });

  await t.step("uses a named line the user may send on", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(rest("POST", "rpc/report_whatsapp_sender_usable", true)),
        to("0501234567", NAMED),
      ),
    );
  });

  await t.step("refuses a named line the user may not send on", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(rest("POST", "rpc/report_whatsapp_sender_usable", false)),
        to("0501234567", NAMED),
      ),
    );
  });

  await t.step(
    "uses a service call's line shared with the tenant",
    async () => {
      await assertSnapshot(
        t,
        await send(
          userSend(
            greenLine({ tenant_id: OTHER_TENANT, user_id: OWNER }),
            rest("POST", "rpc/tenant_can_use_integration", true),
          ),
          {
            auth: `Bearer ${SERVICE_KEY}`,
            body: {
              ...to("0501234567", NAMED).body,
              senderUserId: USER,
              sendKind: "staff_alert",
            },
          },
        ),
      );
    },
  );

  await t.step("drops a service call's unshared line", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(
          greenLine({ tenant_id: OTHER_TENANT, user_id: OWNER }),
          rest("POST", "rpc/tenant_can_use_integration", false),
        ),
        {
          auth: `Bearer ${SERVICE_KEY}`,
          body: {
            ...to("0501234567", NAMED).body,
            senderUserId: USER,
            sendKind: "staff_alert",
          },
        },
      ),
    );
  });

  await t.step("keeps a super admin's line of another tenant", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(
          superAdmin(true),
          greenLine({ tenant_id: OTHER_TENANT, user_id: OWNER }),
          rest("POST", "rpc/report_whatsapp_sender_usable", true),
        ),
        to("0501234567", NAMED),
      ),
    );
  });
});

Deno.test("send-green-api-message sends", async (t) => {
  await t.step("quotes the message it replies to", async () => {
    await assertSnapshot(
      t,
      await send(userSend(), to("0501234567", { quotedMessageId: "BAE5-0" })),
    );
  });

  await t.step("refuses a service staff alert to a client", async () => {
    await assertSnapshot(
      t,
      await send(userSend(recipient("client", [CLIENT])), {
        auth: `Bearer ${SERVICE_KEY}`,
        body: {
          ...to("0501234567").body,
          clientId: CLIENT,
          senderUserId: USER,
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

  await t.step("sends a new lead alert once", async () => {
    await assertSnapshot(
      t,
      await send(userSend(), {
        body: { ...to("0501234567").body, message: "ליד חדש: דנה" },
      }),
    );
  });

  await t.step("skips an identical new lead alert", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(
          rest(
            "POST",
            "lead_notification_events",
            new Status(409, { code: "23505", message: "duplicate key" }),
          ),
        ),
        { body: { ...to("0501234567").body, message: "ליד חדש: דנה" } },
      ),
    );
  });

  await t.step("answers Green's error with 500", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(
          external("api.green-api.com", new Status(466, { message: "quota" })),
        ),
      ),
    );
  });

  await t.step("still succeeds when the history row fails", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(
          rest("POST", "chat_messages", new Status(500, { message: "x" })),
        ),
      ),
    );
  });

  await t.step("logs a service send with its kind", async () => {
    await assertSnapshot(
      t,
      await send(userSend(), {
        auth: `Bearer ${SERVICE_KEY}`,
        body: {
          ...to("0501234567").body,
          senderUserId: USER,
          sendKind: "staff_alert",
          sendRef: "r-1",
        },
      }),
    );
  });
  await t.step(
    "checks a group against the staging allowlist as a group",
    async () => {
      Deno.env.set("APP_ENV", "staging");
      Deno.env.set("STAGING_SAFE_MODE", "true");
      Deno.env.set("STAGING_ALLOWED_PHONE_NUMBERS", "120363");
      try {
        await assertSnapshot(
          t,
          await send(
            userSend(
              tenantOf("whatsapp_groups", { group_chat_id: "120363@g.us" }),
            ),
            { body: { tenantId: TENANT, groupId: GROUP, message: "שלום" } },
          ),
        );
      } finally {
        Deno.env.delete("APP_ENV");
        Deno.env.delete("STAGING_SAFE_MODE");
        Deno.env.delete("STAGING_ALLOWED_PHONE_NUMBERS");
      }
    },
  );
});
