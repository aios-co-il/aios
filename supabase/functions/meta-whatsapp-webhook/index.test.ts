// meta-whatsapp-webhook: a delivery signed by Kapso is accepted with
// KAPSO_WEBHOOK_SECRET and only reaches lines connected through Kapso.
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

/**
 * Posts the status event signed with `signature`; number 555 is a line of
 * the tenant, connected through Kapso when `kapsoLine` is true.
 */
async function deliver(signature: string, kapsoLine: boolean) {
  const request = new Request("http://functions.test/meta-whatsapp-webhook", {
    method: "POST",
    headers: { "x-webhook-signature": signature },
    body: statusEvent,
  });
  return await callServedHandler(
    handler,
    request,
    {
      "GET /tenant_integrations": [
        {
          id: "line-1",
          tenant_id: TENANT,
          user_id: null,
          // A user can write this; only kapso_whatsapp_lines decides.
          settings: { provider: "kapso", phone_number_id: "555" },
        },
      ],
      "GET /kapso_whatsapp_lines": kapsoLine
        ? [{ integration_id: "line-1", tenant_id: TENANT }]
        : [],
    },
    {},
  );
}

/** Runs `body` with KAPSO_WEBHOOK_SECRET set. */
async function withKapsoSecret(body: () => Promise<void>) {
  Deno.env.set("KAPSO_WEBHOOK_SECRET", SECRET);
  try {
    await body();
  } finally {
    Deno.env.delete("KAPSO_WEBHOOK_SECRET");
  }
}

/** Whether the handler went on to the line's sent messages. */
function readsChatMessages(rest: Array<{ path: string }>): boolean {
  return rest.some((call) => call.path === "/chat_messages");
}

Deno.test("a Kapso-signed event reaches a Kapso line", async () => {
  await withKapsoSecret(async () => {
    const signature = await hmacSha256Hex(SECRET, statusEvent);

    const { response, rest } = await deliver(signature, true);

    assertEquals(response.status, 200);
    assertEquals(readsChatMessages(rest), true);
  });
});

Deno.test(
  "a Kapso-signed event never touches a line Kapso did not connect",
  async () => {
    await withKapsoSecret(async () => {
      const signature = await hmacSha256Hex(SECRET, statusEvent);

      const { response, rest } = await deliver(signature, false);

      assertEquals(response.status, 200);
      assertEquals(readsChatMessages(rest), false);
    });
  },
);

Deno.test("a wrong Kapso signature is refused", async () => {
  await withKapsoSecret(async () => {
    const { response, rest } = await deliver("deadbeef", true);

    assertEquals(response.status, 403);
    assertEquals(rest, []);
  });
});

Deno.test(
  "a Kapso signature without the secret configured answers 503",
  async () => {
    const { response, rest } = await deliver("deadbeef", true);

    assertEquals(response.status, 503);
    assertEquals(rest, []);
  },
);

Deno.test("a Meta-signed event never touches a Kapso line", async () => {
  Deno.env.set("META_APP_SECRET", "meta-secret");
  Deno.env.set("META_WHATSAPP_WEBHOOK_VERIFY_TOKEN", "verify");
  try {
    const signature = `sha256=${await hmacSha256Hex("meta-secret", statusEvent)}`;
    const request = new Request("http://functions.test/meta-whatsapp-webhook", {
      method: "POST",
      headers: { "x-hub-signature-256": signature },
      body: statusEvent,
    });

    const { response, rest } = await callServedHandler(
      handler,
      request,
      {
        "GET /tenant_integrations": [
          { id: "line-1", tenant_id: TENANT, user_id: null, settings: {} },
        ],
        "GET /kapso_whatsapp_lines": [{ integration_id: "line-1" }],
      },
      {},
    );

    assertEquals(response.status, 200);
    assertEquals(readsChatMessages(rest), false);
  } finally {
    Deno.env.delete("META_APP_SECRET");
    Deno.env.delete("META_WHATSAPP_WEBHOOK_VERIFY_TOKEN");
  }
});
