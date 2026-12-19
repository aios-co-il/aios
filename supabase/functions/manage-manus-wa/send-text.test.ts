import { assertEquals, assertRejects } from "jsr:@std/assert@1";

import { hashWhatsAppBody } from "../_shared/facebook-lead-dedup.ts";
import {
  echoWorld,
  LINE,
  LINE_PHONE,
  TENANT,
} from "../_shared/whatsapp-channel/private-echo.test-fixture.ts";
import { sendLineText } from "./send-text.ts";

const GATEWAY = "https://gateway.test";

/** The line on GATEWAY, as manage-manus-wa resolved it from its row. */
const LINE_ROW = { id: LINE, tenant_id: TENANT };

/** Runs send_message's send with the gateway answering [reply]; returns the intents it saw at the gateway call. */
async function sendWith(
  world: ReturnType<typeof echoWorld>,
  reply: () => Response,
  integration: { id: string; tenant_id: string | null } | null = LINE_ROW,
) {
  const atGateway: Array<Array<Record<string, unknown>>> = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (input: string | URL | Request) => {
    if (
      !String(input instanceof Request ? input.url : input).startsWith(GATEWAY)
    ) {
      return realFetch(input);
    }
    atGateway.push([...world.tables.whatsapp_outbound_intents]);
    return Promise.resolve(reply());
  };
  try {
    return {
      atGateway,
      response: await sendLineText(
        world.db,
        { base: GATEWAY, instanceId: "inst-1", apiKey: "key-1", integration },
        { to: LINE_PHONE, message: "שלום" },
        {},
      ),
    };
  } finally {
    globalThis.fetch = realFetch;
  }
}

Deno.test("manage-manus-wa send_message's outbound intent", async (t) => {
  await t.step(
    "is recorded for the line before the gateway call and kept when the send goes out",
    async () => {
      const world = echoWorld();
      const { atGateway, response } = await sendWith(world, () =>
        Response.json({ success: true }),
      );
      assertEquals(await response.json(), {
        success: true,
        sentTo: LINE_PHONE,
        result: { success: true },
      });
      assertEquals(
        atGateway.map((rows) =>
          rows.map(({ tenant_id, integration_id, chat_key, message_hash }) => ({
            tenant_id,
            integration_id,
            chat_key,
            message_hash,
          })),
        ),
        [
          [
            {
              tenant_id: TENANT,
              integration_id: LINE,
              chat_key: "501112222",
              message_hash: await hashWhatsAppBody("שלום"),
            },
          ],
        ],
      );
      assertEquals(world.tables.whatsapp_outbound_intents.length, 1);
    },
  );

  await t.step("is released when the gateway refuses the send", async () => {
    const world = echoWorld();
    await assertRejects(() =>
      sendWith(world, () => Response.json({ error: "bad" }, { status: 400 })),
    );
    assertEquals(world.tables.whatsapp_outbound_intents, []);
  });

  await t.step("is not recorded for a line with no tenant", async () => {
    const world = echoWorld();
    await sendWith(world, () => Response.json({ success: true }), {
      id: LINE,
      tenant_id: null,
    });
    assertEquals(world.tables.whatsapp_outbound_intents, []);
  });
});
