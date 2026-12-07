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

/** Posts the status event signed with `signature`, the line answering with `settings`. */
async function deliver(signature: string, settings: Record<string, unknown>) {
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
        { id: "line-1", tenant_id: TENANT, user_id: null, settings },
      ],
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

    const { response, rest } = await deliver(signature, {
      provider: "kapso",
      phone_number_id: "555",
    });

    assertEquals(response.status, 200);
    assertEquals(readsChatMessages(rest), true);
  });
});

Deno.test("a Kapso-signed event never touches a direct Meta line", async () => {
  await withKapsoSecret(async () => {
    const signature = await hmacSha256Hex(SECRET, statusEvent);

    const { response, rest } = await deliver(signature, {
      phone_number_id: "555",
    });

    assertEquals(response.status, 200);
    assertEquals(readsChatMessages(rest), false);
  });
});

Deno.test("a wrong Kapso signature is refused", async () => {
  await withKapsoSecret(async () => {
    const { response, rest } = await deliver("deadbeef", {
      provider: "kapso",
    });

    assertEquals(response.status, 403);
    assertEquals(rest, []);
  });
});

Deno.test(
  "a Kapso signature without the secret configured answers 503",
  async () => {
    const { response, rest } = await deliver("deadbeef", { provider: "kapso" });

    assertEquals(response.status, 503);
    assertEquals(rest, []);
  },
);
