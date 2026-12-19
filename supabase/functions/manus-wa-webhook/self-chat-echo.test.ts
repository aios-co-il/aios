// The private self-chat echo guard in the webhook's real order: the message's chat_messages row
// is stored first (index.ts), then the message is routed (routePrivateMessage).
import { assert, assertEquals, assertNotEquals } from "jsr:@std/assert@1";
import { routePrivateMessage } from "../_shared/project-routes/private.ts";
import { whatsAppChatKey } from "../_shared/project-routes/focus-store.ts";
import { lineSendIntent } from "../_shared/whatsapp-channel/outbound-intent.ts";
import {
  echoWorld,
  LINE_PHONE,
  MANUS_LINE,
  SENDER,
  SUPABASE_URL,
  TENANT,
} from "../_shared/whatsapp-channel/private-echo.test-fixture.ts";
import { withConsoleLines } from "../_shared/testing/console-errors.ts";
import { withRuntime } from "../_shared/testing/served-handler.ts";
import { manusLineColumns } from "./line-row.ts";

const CTO = {
  id: "route-cto",
  tenant_id: TENANT,
  owner_user_id: SENDER,
  trigger_word: "CTO",
  aliases: [],
  label: "CTO",
  description: null,
  cloud_session_id: "session_abc",
  allowed_phones: [LINE_PHONE],
  emoji: "🛠️",
  is_default: false,
  engine: "claude",
  active: true,
  purpose: "chat",
  created_at: "2026-12-01T00:00:00.000Z",
  grok_webhook_url: null,
  grok_webhook_auth: null,
  grok_webhook_signature_header: null,
};

/** Stores the owner's self-chat message as manus-wa-webhook does, then routes it. */
async function webhookReceives(
  world: ReturnType<typeof echoWorld>,
  text: string,
) {
  const { error } = await world.db.from("chat_messages").insert({
    client_id: null,
    lead_id: null,
    tenant_id: TENANT,
    ...manusLineColumns(MANUS_LINE, TENANT),
    message_text: text,
    direction: "outbound",
    channel: "whatsapp",
    sender_phone: LINE_PHONE,
    raw_provider_data: { id: "wamid-self-1", fromMe: true, _voice: null },
  });
  assertEquals(error, null);
  const env = { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: "service-role-key" };
  const { result, logged } = await withConsoleLines("log", () =>
    withRuntime({ env, fetch: world.http.fetch }, () =>
      routePrivateMessage(world.db, {
        tenantId: TENANT,
        integrationId: MANUS_LINE.id,
        connectionUserId: SENDER,
        senderPhone: LINE_PHONE,
        messageText: text,
        linePhone: LINE_PHONE,
        outgoing: true,
        carmenLine: true,
      }),
    ),
  );
  return { routed: result, logged };
}

/** The tables routing read or wrote, in order. */
function touched(world: ReturnType<typeof echoWorld>): Array<string> {
  return world.http.calls
    .map((call) => call.url.pathname.replace("/rest/v1/", ""))
    .filter((table) => table.startsWith("carmen_project_"));
}

Deno.test({
  name: "manus-wa-webhook self-chat echo",
  // supabase-js starts an unref'd auth refresh timer per client.
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async (t) => {
    await t.step(
      "the owner's own message is routed, not taken for an echo of the row just stored for it",
      async () => {
        const world = echoWorld();
        const { routed, logged } = await webhookReceives(
          world,
          "CTO תבדוק את ה-CI",
        );
        assertNotEquals(routed, {
          handled: true,
          provider: "self_echo",
          ack: "",
        });
        assert(!logged.includes("self-chat echo dropped"), logged);
        assert(touched(world).includes("carmen_project_routes"));
      },
    );

    await t.step("the owner's label-shaped line is routed too", async () => {
      const world = echoWorld();
      const { routed } = await webhookReceives(world, "לילו:\nתבדוק את ה-PR");
      assertNotEquals(routed, {
        handled: true,
        provider: "self_echo",
        ack: "",
      });
    });

    await t.step(
      "a project answer mirrored before send-manus-wa-message stored its row is dropped by its intent, and the chat's focus is not touched",
      async () => {
        const world = echoWorld({
          carmen_project_routes: [CTO],
          carmen_project_focus: [
            {
              tenant_id: TENANT,
              chat_key: whatsAppChatKey(LINE_PHONE),
              route_id: CTO.id,
              updated_at: new Date().toISOString(),
            },
          ],
        });
        const answer = "📣 *CTO*\nה-CI ירוק, אפשר למזג";
        await lineSendIntent(world.db, MANUS_LINE, LINE_PHONE, answer);

        const { routed, logged } = await webhookReceives(world, answer);

        assertEquals(routed, { handled: true, provider: "self_echo", ack: "" });
        assert(logged.includes("self-chat echo dropped"), logged);
        assert(logged.includes("outbound_intent"), logged);
        assertEquals(touched(world), []);
        assertEquals(world.tables.whatsapp_outbound_intents, []);
      },
    );
  },
});
