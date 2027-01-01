import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { forwardReply, type PrivateReply } from "./forward.ts";
import {
  DANI,
  DANI_PHONE,
  LINE,
  ORG,
  OTHER_LINE,
  OTHER_ORG,
  outbound,
  minutesAgo,
  replyDb,
  replyOf,
  replyTables,
  REPLIER,
  sentForDani,
} from "./reply-forward.test-fixture.ts";

type Tables = Parameters<typeof replyTables>[0];

/** The WhatsApp messages that leave when this reply arrives. */
async function forwarded(
  tables: Tables = {},
  reply: Partial<PrivateReply> = {},
) {
  const { db, sends, send } = replyDb(replyTables(tables));
  await forwardReply(db, replyOf(reply), send);
  return sends;
}

describe("forwardReply", () => {
  it("sends the reply to the person the message was sent for", async () => {
    assertEquals(await forwarded(), [
      {
        integrationId: LINE,
        tenantId: ORG,
        phoneNumber: DANI_PHONE,
        senderUserId: DANI,
        message:
          'התקבלה תשובה מ-נועה (0500000009):\n> מחר בעשר\n\nבתשובה להודעה ששלחתי: "שלום, מתי נוח לדבר?"',
        sendKind: "staff_alert",
      },
    ]);
  });

  it("names the client, the lead or the staff member", async () => {
    const cards = {
      clients: [{ id: "c1", tenant_id: ORG, name: "חברת אלף" }],
      leads: [{ id: "l1", tenant_id: ORG, contact_name: "רון" }],
    };
    const [client] = await forwarded(cards, { clientId: "c1" });
    const [lead] = await forwarded(cards, { leadId: "l1" });
    const [staff] = await forwarded({
      agent_approval_queue: [
        sentForDani({
          tool_name: "send_whatsapp_to_staff",
          tool_input: { staff_id: "s1", message: "מה המצב?" },
          execution_result: {
            phone: REPLIER,
            integration_id: LINE,
            staff_name: "יעל",
          },
        }),
      ],
    });

    assertEquals(String(client.message).includes("מ-חברת אלף ("), true);
    assertEquals(String(lead.message).includes("מ-רון ("), true);
    assertEquals(String(staff.message).includes("מ-יעל ("), true);
  });

  it("labels a picture that came without words", async () => {
    const [sent] = await forwarded(
      {},
      { payload: { mediaType: "image" }, messageText: "[מדיה]" },
    );
    assertEquals(String(sent.message).includes("> 📷 [תמונה]"), true);
  });

  it("stays silent when nothing was sent for a person to this phone here", async () => {
    const silent: Array<Tables> = [
      { agent_approval_queue: [] },
      { agent_approval_queue: [sentForDani({ tenant_id: OTHER_ORG })] },
      { agent_approval_queue: [sentForDani({ status: "pending" })] },
      {
        agent_approval_queue: [
          sentForDani({
            tool_input: { phone: REPLIER, integrationId: OTHER_LINE },
          }),
        ],
      },
      {
        agent_approval_queue: [
          // The same last digits, another number.
          sentForDani({
            tool_input: { phone: "0521110009", integrationId: LINE },
          }),
        ],
      },
      {
        agent_approval_queue: [
          sentForDani({ created_at: minutesAgo(8 * 24 * 60) }),
        ],
      },
    ];
    for (const tables of silent) {
      assertEquals(await forwarded(tables), []);
    }
  });

  it("stays silent once something else went out to that phone", async () => {
    const message = "שלום, מתי נוח לדבר?";

    assertEquals(
      await forwarded({ chat_messages: [outbound("תזכורת לפגישה", 5)] }),
      [],
    );
    assertEquals(
      (await forwarded({ chat_messages: [outbound(message, 59)] })).length,
      1,
    );
    assertEquals(
      (await forwarded({ chat_messages: [outbound("קודם", 90)] })).length,
      1,
    );
  });

  it("stays silent once someone typed in that chat on the line's own phone", async () => {
    const payload = { chatId: "111222333444555@lid" };
    const typed = {
      ...outbound("נדבר בערב", 5),
      sender_phone: "",
      raw_provider_data: payload,
    };
    const elsewhere = {
      ...typed,
      raw_provider_data: { chatId: "999888777666555@lid" },
    };

    assertEquals(await forwarded({ chat_messages: [typed] }, { payload }), []);
    assertEquals(
      (await forwarded({ chat_messages: [elsewhere] }, { payload })).length,
      1,
    );
  });

  it("follows a quote past later messages", async () => {
    const sends = await forwarded(
      { chat_messages: [outbound("תזכורת לפגישה", 5)] },
      { quotedBody: "שלום, מתי נוח" },
    );
    assertEquals(sends.length, 1);
  });

  it("follows a list send to the phone it reached", async () => {
    const list = sentForDani({
      tool_name: "send_whatsapp_list",
      tool_input: { phones: [REPLIER], message: "הזמנה לכנס" },
      execution_result: { broadcast_id: "b1" },
    });
    const recipient = {
      tenant_id: ORG,
      broadcast_id: "b1",
      phone: REPLIER,
      sent_at: minutesAgo(30),
      broadcasts: { integration_id: LINE },
    };
    const reached = { agent_approval_queue: [list] };

    assertEquals(
      (await forwarded({ ...reached, broadcast_recipients: [recipient] }))
        .length,
      1,
    );
    assertEquals(
      await forwarded({
        ...reached,
        broadcast_recipients: [{ ...recipient, sent_at: null }],
      }),
      [],
    );
  });

  it("never sends people their own words, an approval code or to a former member", async () => {
    const own = sentForDani({
      tool_input: { phone: DANI_PHONE, integrationId: LINE },
    });
    assertEquals(
      await forwarded({ agent_approval_queue: [own] }, { phone: DANI_PHONE }),
      [],
    );
    assertEquals(await forwarded({}, { messageText: "כן 4821" }), []);
    assertEquals(await forwarded({ tenant_users: [] }), []);
  });

  it("arrives on the line the person talks to their own Claude on", async () => {
    const [sent] = await forwarded({
      tenant_claude_links: [
        {
          id: "link",
          tenant_id: ORG,
          user_id: DANI,
          integration_id: OTHER_LINE,
          status: "active",
        },
      ],
      tenant_claude_routes: [
        {
          id: "route",
          tenant_id: ORG,
          link_id: "link",
          active: true,
          delivery: "routine_fire",
          allowed_phones: [DANI_PHONE],
        },
      ],
    });
    assertEquals(sent.integrationId, OTHER_LINE);
  });

  it("fails loudly when a read or the send fails", async () => {
    const unread = replyDb(replyTables(), { agent_approval_queue: "down" });
    await assertRejects(
      () => forwardReply(unread.db, replyOf(), unread.send),
      Error,
      "down",
    );
    const refused = replyDb(replyTables(), {}, 500);
    await assertRejects(
      () => forwardReply(refused.db, replyOf(), refused.send),
      Error,
      "send 500",
    );
  });
});
