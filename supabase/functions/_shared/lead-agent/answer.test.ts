import {
  assertEquals,
  assertStringIncludes,
  assertNotMatch,
} from "jsr:@std/assert@1";
import type { CarmenContext } from "../carmen/whatsapp-session/contracts.ts";
import { resolved } from "../client-send/fake-guard-db.ts";
import type { Row } from "../testing/fake-supabase-rows.ts";
import { ANSWER, turn } from "./lead-turn.test-fixture.ts";
import {
  LEAD,
  LINE,
  message,
  ORG,
  OTHER_ORG,
  OWNER,
  PHONE,
  salesOrg,
} from "./lead-world.test-fixture.ts";

Deno.test("answerLeadTurn answers the org's lead", async (t) => {
  const { result, tables, net } = await turn(salesOrg());

  await t.step("on the org's own line, as the line's owner", () => {
    assertEquals(result, { handled: true, outcome: "active" });
    assertEquals(net.sends, [
      {
        tenantId: ORG,
        senderUserId: OWNER,
        integrationId: LINE,
        leadId: LEAD,
        phoneNumber: PHONE,
        message: "שלום דנה",
        sendKind: "carmen",
      },
    ]);
  });

  await t.step("and updates only its card", () => {
    assertEquals(
      tables.lead_updates.map((row) => [row.lead_id, row.content]),
      [[LEAD, "סוכן הלידים: מחפשת ייעוץ"]],
    );
    assertEquals(tables.leads[0].status, "contacted");
    assertEquals(tables.automation_logs.length, 1);
  });

  await t.step("with no tools and nothing of another lead", async () => {
    const org = salesOrg();
    org.leads.push({
      ...org.leads[0],
      id: "other-lead",
      contact_name: "ליד אחר",
      notes: "סוד",
    });
    const { net } = await turn(org);
    const [prompt] = net.prompts;
    assertEquals("tools" in prompt, false);
    assertStringIncludes(prompt.messages[0].content, "דנה כהן");
    assertStringIncludes(prompt.messages[0].content, "לדבר על ייעוץ בלבד");
    assertNotMatch(prompt.messages[0].content, /ליד אחר|סוד/);
  });
});

Deno.test(
  "answerLeadTurn leaves everyone else to the normal flow",
  async (t) => {
    const cases: Array<[string, Row, Partial<CarmenContext>?]> = [
      ["a phone nobody knows", resolved("unknown")],
      ["a client", resolved("client", ["c-1"])],
      [
        "staff who filled a form",
        resolved("lead", [], { lead_id: LEAD, sender_staff: true }),
      ],
      ["a group", resolved("lead", [], { lead_id: LEAD }), { isGroup: true }],
      [
        "another line",
        resolved("lead", [], { lead_id: LEAD }),
        { integrationId: "line-2" },
      ],
    ];
    for (const [name, recipient, ctx] of cases) {
      await t.step(name, async () => {
        const { result, net } = await turn(salesOrg(), { recipient, ctx });
        assertEquals(result, null);
        assertEquals(net.sends, []);
      });
    }

    await t.step("a lead of another org the resolver can see", async () => {
      const org = salesOrg();
      org.leads[0].tenant_id = OTHER_ORG;
      const { result, net } = await turn(org);
      assertEquals(result, null);
      assertEquals(net.sends, []);
    });

    await t.step("a line another org owns", async () => {
      const org = salesOrg();
      org.tenant_integrations[0].tenant_id = OTHER_ORG;
      assertEquals((await turn(org)).result, null);
    });
  },
);

Deno.test("answerLeadTurn stays silent", async (t) => {
  await t.step(
    "on a picture with no words, and keeps it from Carmen",
    async () => {
      const { result, net } = await turn(salesOrg(), {
        ctx: { messageText: "" },
      });
      assertEquals(result, { handled: true, outcome: "active" });
      assertEquals(net.prompts, []);
    },
  );

  await t.step(
    "while a person from the org is writing to the lead",
    async () => {
      const org = salesOrg();
      org.chat_messages.push(
        message("outbound", "כאן רון, מה שלומך?", 30, { send_kind: "chat" }),
      );
      const { result, net } = await turn(org);
      assertEquals(result, { handled: true, outcome: "active" });
      assertEquals(net.prompts, []);
    },
  );

  await t.step(
    "when the lead kept writing while the model thought",
    async () => {
      const org = salesOrg();
      const { net } = await turn(org, {
        onModel: () =>
          org.chat_messages.push(message("inbound", "ועוד משהו", 0)),
      });
      assertEquals(net.sends, []);
    },
  );

  await t.step(
    "when a person took the chat over while the model thought",
    async () => {
      const org = salesOrg();
      const { net } = await turn(org, {
        onModel: () =>
          org.chat_messages.push(
            message("outbound", "כאן רון", 0, { send_kind: "chat" }),
          ),
      });
      assertEquals([net.prompts.length, net.sends], [1, []]);
      assertEquals(org.agent_approval_queue, []);
    },
  );

  await t.step("while a person is writing from the line's phone", async () => {
    const org = salesOrg();
    org.chat_messages.push(typedOnPhone("כאן שרון"));
    const { result, net } = await turn(org);
    assertEquals(result, { handled: true, outcome: "active" });
    assertEquals(net.prompts, []);
  });

  await t.step(
    "with a lead outside the chosen statuses, and keeps it from Carmen",
    async () => {
      const { result, tables, net } = await turn(followUpOrg("no_answer"));
      assertEquals(result, { handled: true, outcome: "active" });
      assertEquals([net.prompts, tables.lead_updates ?? []], [[], []]);
    },
  );

  await t.step("when a newer message is already there to answer", async () => {
    const org = salesOrg();
    org.chat_messages.push(message("inbound", "הלו?", 0));
    const { net } = await turn(org);
    assertEquals(net.prompts, []);
  });
});

Deno.test("answerLeadTurn answers a lead in a chosen status", async () => {
  const { net } = await turn(followUpOrg("follow_up"));
  assertEquals(net.sends.length, 1);
});

Deno.test(
  "the phone's echo of an automation's message is no person",
  async () => {
    const org = salesOrg();
    org.chat_messages.push(
      message("outbound", "רק מוודאים שראית", 30, { send_kind: "automation" }),
      typedOnPhone("רק מוודאים שראית"),
    );
    assertEquals((await turn(org)).net.sends.length, 1);
  },
);

/** An org whose agent answers only leads in "follow_up", with its lead in `status`. */
function followUpOrg(status: string): Record<string, Array<Row>> {
  const org = salesOrg();
  org.leads[0].response_status = status;
  Object.assign(Object(org.automation_flow_steps[0].configuration), {
    carmen_lead_response_statuses: ["follow_up"],
  });
  return org;
}

/** A message typed on the line's phone, as the gateway webhook stores it. */
function typedOnPhone(text: string): Row {
  return message("outbound", text, 30, {
    id: `typed-${text}`,
    sender_phone: "",
    raw_provider_data: { recipientPhone: PHONE },
  });
}

Deno.test("a status that is not a stage of the org is not saved", async () => {
  const org = salesOrg();
  await turn(org, { answer: { ...ANSWER, status: "closed_won" } });
  assertEquals(org.leads[0].status, "new");
});
