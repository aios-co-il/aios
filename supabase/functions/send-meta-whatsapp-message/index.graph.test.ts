// Characterization of send-meta-whatsapp-message's send: the transport, the
// Graph payload for a text or a template, Meta's errors, and the chat history
// row. Each response and every request is pinned in a snapshot.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import {
  CLIENT,
  contactRow,
  metaLine,
  send,
  SERVICE_KEY,
  TENANT,
  USER,
  userSend,
} from "./recorded.test-fixture.ts";
import {
  external,
  rest,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const TEMPLATE = {
  name: "welcome",
  language: "he",
  components: [
    {
      type: "body",
      parameters: [{ type: "text", text: "דנה" }, { type: "text" }],
    },
  ],
};

Deno.test("send-meta-whatsapp-message transport", async (t) => {
  await t.step("answers a line without a token", async () => {
    await assertSnapshot(
      t,
      await send(userSend(rest("GET", "meta_whatsapp_tokens", []))),
    );
  });

  await t.step("sends a Kapso line through Kapso's proxy", async () => {
    Deno.env.set("KAPSO_API_KEY", "kapso-key");
    try {
      await assertSnapshot(
        t,
        await send(
          userSend(
            metaLine({
              settings: { phone_number_id: "pn-1", provider: "kapso" },
            }),
            rest("GET", "kapso_whatsapp_lines", [
              { phone_number_id: "pn-1", waba_id: null },
            ]),
          ),
        ),
      );
    } finally {
      Deno.env.delete("KAPSO_API_KEY");
    }
  });

  await t.step("answers a line with no phone number id", async () => {
    await assertSnapshot(t, await send(userSend(metaLine({ settings: {} }))));
  });

  await t.step("prefers the settings' number to the instance id", async () => {
    await assertSnapshot(
      t,
      await send(userSend(metaLine({ instance_id: "pn-other" }))),
    );
  });

  await t.step("falls back to the line's instance id", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(
          metaLine({
            settings: { graph_version: "v99.0" },
            instance_id: "pn-1",
          }),
        ),
      ),
    );
  });
});

Deno.test("send-meta-whatsapp-message sends", async (t) => {
  await t.step("sends a template and logs its text", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(
          external("/waba-1/message_templates", {
            data: [
              {
                name: "welcome",
                language: "he",
                components: [{ type: "BODY", text: "שלום {{1}}, {{2}}" }],
              },
            ],
          }),
        ),
        {
          body: {
            tenantId: TENANT,
            phoneNumber: "0501234567",
            template: TEMPLATE,
          },
        },
      ),
    );
  });

  await t.step("logs a template it cannot render by name", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(external("/message_templates", new Status(500, {}))),
        {
          body: {
            tenantId: TENANT,
            phoneNumber: "0501234567",
            template: { name: "promo" },
          },
        },
      ),
    );
  });

  await t.step("answers Meta's error with an explanation", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(
          external(
            "/pn-1/messages",
            new Status(400, {
              error: {
                code: 131047,
                message: "Re-engagement",
                error_data: { details: "24h" },
              },
            }),
          ),
        ),
      ),
    );
  });

  await t.step("passes on an error inside a 200 as 200", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(external("/pn-1/messages", { error: { message: "odd" } })),
      ),
    );
  });

  await t.step("answers a reply that is not JSON", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(
          external(
            "/pn-1/messages",
            new Response("bad gateway", { status: 502 }),
          ),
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
      await send(userSend(contactRow("clients")), {
        auth: `Bearer ${SERVICE_KEY}`,
        body: {
          clientId: CLIENT,
          senderUserId: USER,
          message: "שלום",
          sendKind: "staff_alert",
          sendRef: "ref-1",
        },
      }),
    );
  });
});
