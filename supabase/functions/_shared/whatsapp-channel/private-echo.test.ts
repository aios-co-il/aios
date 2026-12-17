import { assertEquals } from "jsr:@std/assert@1";
import {
  ownPrivateEchoSource,
  PRIVATE_ECHO_WINDOW_MS,
  type PrivateEchoCheck,
} from "./private-echo.ts";
import { lineSendIntent, recordOutboundIntent } from "./outbound-intent.ts";
import {
  echoWorld,
  LINE,
  LINE_PHONE,
  MANUS_LINE,
  OTHER_LINE,
  OTHER_TENANT,
  senderRow,
  TENANT,
} from "./private-echo.test-fixture.ts";

const REPLY = "📣 *CTO*\nה-CI ירוק";

/** The mirror of REPLY on the line's chat with itself, as the guard is asked about it. */
function mirror(overrides: Partial<PrivateEchoCheck> = {}): PrivateEchoCheck {
  return {
    tenantId: TENANT,
    integrationId: LINE,
    chatPhone: LINE_PHONE,
    messageText: REPLY,
    now: new Date(),
    ...overrides,
  };
}

Deno.test("ownPrivateEchoSource", async (t) => {
  await t.step(
    "a send's intent, recorded before its gateway call, explains its mirror once",
    async () => {
      const { db, tables } = echoWorld();
      await lineSendIntent(db, MANUS_LINE, LINE_PHONE, REPLY);

      assertEquals(await ownPrivateEchoSource(db, mirror()), "outbound_intent");
      assertEquals(tables.whatsapp_outbound_intents, []);
      // The owner typing the same text again is a message, not a second mirror.
      assertEquals(await ownPrivateEchoSource(db, mirror()), null);
    },
  );

  await t.step(
    "an intent of another line, tenant or chat explains nothing",
    async () => {
      const { db, tables } = echoWorld();
      await recordOutboundIntent(db, {
        tenantId: TENANT,
        integrationId: OTHER_LINE,
        phone: LINE_PHONE,
        messageText: REPLY,
      });
      await recordOutboundIntent(db, {
        tenantId: OTHER_TENANT,
        integrationId: LINE,
        phone: LINE_PHONE,
        messageText: REPLY,
      });
      await recordOutboundIntent(db, {
        tenantId: TENANT,
        integrationId: LINE,
        phone: "972509999999",
        messageText: REPLY,
      });

      assertEquals(await ownPrivateEchoSource(db, mirror()), null);
      assertEquals(tables.whatsapp_outbound_intents.length, 3);
    },
  );

  await t.step(
    "a refused send's released intent and an expired one explain nothing",
    async () => {
      const { db, tables } = echoWorld();
      const refused = await lineSendIntent(db, MANUS_LINE, LINE_PHONE, REPLY);
      await refused.release();
      assertEquals(tables.whatsapp_outbound_intents, []);
      await lineSendIntent(db, MANUS_LINE, LINE_PHONE, REPLY);

      const later = new Date(Date.now() + 11 * 60 * 1000);
      assertEquals(
        await ownPrivateEchoSource(db, mirror({ now: later })),
        null,
      );
    },
  );

  await t.step("a group send records no intent", async () => {
    const { db, tables } = echoWorld();
    await lineSendIntent(db, MANUS_LINE, "120363416882903532@g.us", REPLY);
    assertEquals(tables.whatsapp_outbound_intents, []);
  });

  await t.step(
    "without an intent, a sender's chat_messages row on this line and chat explains the mirror",
    async () => {
      const { db } = echoWorld({ chat_messages: [senderRow(REPLY)] });
      assertEquals(await ownPrivateEchoSource(db, mirror()), "chat_messages");
    },
  );

  await t.step(
    "a sender's row of another line, chat or older than the window explains nothing",
    async () => {
      const old = new Date(Date.now() - PRIVATE_ECHO_WINDOW_MS - 1000);
      const { db } = echoWorld({
        chat_messages: [
          senderRow(REPLY, { integration_id: OTHER_LINE }),
          senderRow(REPLY, { sender_phone: "972509999999" }),
          senderRow(REPLY, { created_at: old.toISOString() }),
          senderRow(REPLY, { provider: "green_api" }),
        ],
      });
      assertEquals(await ownPrivateEchoSource(db, mirror()), null);
    },
  );

  await t.step(
    "the row manus-wa-webhook stores for the message itself is not its own echo",
    async () => {
      const { db } = echoWorld({
        chat_messages: [
          senderRow(REPLY, {
            sent_by_user_id: null,
            raw_provider_data: { id: "wamid-1", fromMe: true },
          }),
        ],
      });
      assertEquals(await ownPrivateEchoSource(db, mirror()), null);
    },
  );
});
