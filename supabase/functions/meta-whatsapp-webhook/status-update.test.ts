// meta-whatsapp-webhook: a Kapso-signed delivery status updates the sent
// message of a Kapso line, and never a message of a line Kapso did not connect.
import { assertEquals } from "jsr:@std/assert@1";
import {
  callServedHandler,
  loadServedHandler,
} from "../_shared/client-send/served-handler.ts";
import { hmacSha256Hex } from "../_shared/security.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const SECRET = "kapso-hook-secret";

const handler = await loadServedHandler(new URL("./index.ts", import.meta.url));

const statusEvent = JSON.stringify({
  object: "whatsapp_business_account",
  entry: [
    {
      id: "waba-1",
      changes: [
        {
          field: "messages",
          value: {
            metadata: { phone_number_id: "555" },
            statuses: [{ id: "wamid.1", status: "delivered" }],
          },
        },
      ],
    },
  ],
});

/** The status updates the handler wrote to chat_messages. */
async function statusWrites(kapsoLine: boolean) {
  Deno.env.set("KAPSO_WEBHOOK_SECRET", SECRET);
  try {
    const request = new Request("http://functions.test/meta-whatsapp-webhook", {
      method: "POST",
      headers: {
        "x-webhook-signature": await hmacSha256Hex(SECRET, statusEvent),
      },
      body: statusEvent,
    });
    const { response, rest } = await callServedHandler(
      handler,
      request,
      {
        "GET /tenant_integrations": [
          { id: "line-1", tenant_id: TENANT, user_id: null, settings: {} },
        ],
        "GET /kapso_whatsapp_lines": kapsoLine
          ? [{ integration_id: "line-1", tenant_id: TENANT }]
          : [],
        "GET /chat_messages": [
          {
            id: "msg-1",
            raw_provider_data: {
              idMessage: "wamid.1",
              delivery_status: "sent",
            },
          },
        ],
      },
      {},
    );
    assertEquals(response.status, 200);
    return rest
      .filter(
        (call) => call.method === "PATCH" && call.path === "/chat_messages",
      )
      .map(
        (call) =>
          (call.body as { raw_provider_data: { delivery_status: string } })
            .raw_provider_data.delivery_status,
      );
  } finally {
    Deno.env.delete("KAPSO_WEBHOOK_SECRET");
  }
}

Deno.test(
  "a Kapso-signed status updates the Kapso line's message",
  async () => {
    assertEquals(await statusWrites(true), ["delivered"]);
  },
);

Deno.test(
  "a Kapso-signed status never updates a message of a line Kapso did not connect",
  async () => {
    assertEquals(await statusWrites(false), []);
  },
);
