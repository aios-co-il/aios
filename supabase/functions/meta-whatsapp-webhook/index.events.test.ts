// Characterization of meta-whatsapp-webhook: each response and every request
// the handler sends (database, send-meta-whatsapp-message) is pinned in a
// snapshot, so a move-only refactor must leave them unchanged.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import {
  CLIENT,
  CONTACT,
  GRANTEE,
  LINE,
  LINE_ID,
  OWNER,
  change,
  deliver,
  inboundText,
  run,
} from "./index.test-fixture.ts";
import {
  external,
  rest,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const WARM_LINE = {
  ...LINE,
  settings: { ...LINE.settings, warm_auto_reply_enabled: true },
};

Deno.test("meta-whatsapp-webhook gate", async (t) => {
  await t.step("answers Meta's verification challenge", async () => {
    const url =
      "http://fn.test/meta-whatsapp-webhook?hub.mode=subscribe&hub.verify_token=verify-token&hub.challenge=42";
    await assertSnapshot(t, await run(new Request(url)));
  });

  await t.step("refuses a wrong verify token", async () => {
    const url =
      "http://fn.test/meta-whatsapp-webhook?hub.mode=subscribe&hub.verify_token=no&hub.challenge=42";
    await assertSnapshot(t, await run(new Request(url)));
  });

  await t.step("refuses a bad signature", async () => {
    await assertSnapshot(t, await deliver(inboundText("hi"), [], "sha256=00"));
  });

  await t.step("ignores another object type", async () => {
    await assertSnapshot(t, await deliver({ object: "page", entry: [] }));
  });
});

Deno.test("meta-whatsapp-webhook line events", async (t) => {
  await t.step("deactivates the WABA's lines on PARTNER_REMOVED", async () => {
    await assertSnapshot(
      t,
      await deliver(
        {
          object: "whatsapp_business_account",
          entry: [
            {
              id: "waba-1",
              changes: [
                {
                  field: "account_update",
                  value: {
                    event: "PARTNER_REMOVED",
                    phone_number: "972500000002",
                  },
                },
              ],
            },
          ],
        },
        [
          rest("GET", "tenant_integrations", [
            { id: LINE_ID, settings: LINE.settings, tenant_id: LINE.tenant_id },
          ]),
        ],
      ),
    );
  });

  await t.step("records a contacts sync", async () => {
    await assertSnapshot(
      t,
      await deliver(change("smb_app_state_sync", { state_sync: [{}, {}] })),
    );
  });

  await t.step(
    "records history sync progress and stores its messages",
    async () => {
      await assertSnapshot(
        t,
        await deliver(
          change("history", {
            history: [
              {
                metadata: { progress: 40 },
                threads: [
                  {
                    id: CONTACT,
                    messages: [
                      {
                        id: "wamid.H1",
                        from: "972500000002",
                        to: CONTACT,
                        timestamp: "1765400000",
                        type: "text",
                        text: { body: "old reply" },
                      },
                    ],
                  },
                ],
              },
            ],
          }),
        ),
      );
    },
  );

  await t.step(
    "applies a failed delivery status and marks the run",
    async () => {
      await assertSnapshot(
        t,
        await deliver(
          change("messages", {
            statuses: [
              {
                id: "wamid.OUT1",
                status: "failed",
                timestamp: "1765440100",
                errors: [{ code: 131026, title: "undeliverable" }],
              },
            ],
          }),
          [
            rest("GET", "chat_messages", [
              {
                id: "msg-1",
                raw_provider_data: {
                  idMessage: "wamid.OUT1",
                  delivery_status: "sent",
                },
              },
            ]),
          ],
        ),
      );
    },
  );
});

Deno.test("meta-whatsapp-webhook messages", async (t) => {
  await t.step(
    "stores a client's text; no Carmen without a member",
    async () => {
      await assertSnapshot(
        t,
        await deliver(inboundText("שלום"), [
          rest("GET", "clients", [{ id: CLIENT }]),
        ]),
      );
    },
  );

  await t.step("skips a duplicate message", async () => {
    await assertSnapshot(
      t,
      await deliver(inboundText("שלום"), [
        rest("GET", "chat_messages", [{ id: "msg-dup" }]),
      ]),
    );
  });

  await t.step("skips a blocked number", async () => {
    await assertSnapshot(
      t,
      await deliver(inboundText("שלום"), [
        rest("GET", "blocked_contacts", [{ id: "blocked-1" }]),
      ]),
    );
  });

  await t.step("records an opt-in button and thanks the number", async () => {
    await assertSnapshot(
      t,
      await deliver(
        change("messages", {
          contacts: [{ wa_id: CONTACT, profile: { name: "Dana" } }],
          messages: [
            {
              id: "wamid.BTN",
              from: CONTACT,
              timestamp: "1765440000",
              type: "button",
              button: { payload: "LEAD_OPTIN_YES", text: "אני מאשר/ת" },
            },
          ],
        }),
        [
          external("/functions/v1/send-meta-whatsapp-message", {
            success: true,
          }),
        ],
      ),
    );
  });

  await t.step(
    "thanks an inbound text on a warming line and skips Carmen",
    async () => {
      await assertSnapshot(
        t,
        await deliver(inboundText("מי זה?", "wamid.W1"), [
          rest("GET", "tenant_integrations", [WARM_LINE], (c) =>
            c.url.includes("phone_number_id"),
          ),
          external(
            "/functions/v1/send-meta-whatsapp-message",
            new Status(500, { error: "down" }),
          ),
        ]),
      );
    },
  );

  await t.step(
    "copies a shared line's message to the pinned tenant",
    async () => {
      await assertSnapshot(
        t,
        await deliver(inboundText("hello", "wamid.S1"), [
          rest("GET", "integration_tenant_access", [
            { accessing_tenant_id: GRANTEE },
          ]),
          rest("GET", "automation_flow_steps", [
            { automation_id: "auto-1", tenant_id: GRANTEE },
          ]),
          rest("GET", "automations", [{ id: "auto-1", tenant_id: GRANTEE }]),
          rest("GET", "tenant_users", [{ user_id: OWNER }]),
          rest("GET", "carmen_whatsapp_sessions", []),
        ]),
      );
    },
  );

  await t.step("answers 500 when storing fails", async () => {
    await assertSnapshot(
      t,
      await deliver(inboundText("שלום"), [
        rest(
          "POST",
          "chat_messages",
          new Status(500, { message: "insert failed" }),
        ),
      ]),
    );
  });
});
