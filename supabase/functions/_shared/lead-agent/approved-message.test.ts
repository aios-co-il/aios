import { assertEquals } from "jsr:@std/assert@1";
import { resolved } from "../client-send/fake-guard-db.ts";
import type { Json } from "../database.types.ts";
import type { Row } from "../testing/fake-supabase-rows.ts";
import { sendApprovedMessage } from "./approved-message.ts";
import { leadWorld } from "./lead-db.test-fixture.ts";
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
import { outside } from "./outside.test-fixture.ts";

/** Tuesday 22.12.2026 in Israel, by day and by night. */
const DAY = Date.parse("2026-12-22T10:00:00+02:00");
const NIGHT = Date.parse("2026-12-22T23:00:00+02:00");

const DRAFT = {
  lead_id: LEAD,
  integration_id: LINE,
  phone: PHONE,
  message: "שלום דנה",
};

Deno.test(
  "an approved message goes to the lead from the org's line",
  async () => {
    const { result, sends } = await approve(salesOrg());
    assertEquals(result.sent, true);
    assertEquals(sends, [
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
  },
);

Deno.test("an approved message is refused", async (t) => {
  const cases: Array<
    [
      string,
      string,
      {
        change?: (org: Record<string, Array<Row>>) => void;
        recipient?: Row;
        draft?: Json;
      },
    ]
  > = [
    [
      "when the agent was switched off meanwhile",
      "lead_agent_is_off",
      {
        change: (org) => {
          org.automations[0].active = false;
        },
      },
    ],
    [
      "when the line belongs to another org",
      "lead_agent_is_off",
      {
        change: (org) => {
          org.tenant_integrations[0].tenant_id = OTHER_ORG;
        },
      },
    ],
    [
      "when the lead belongs to another org",
      "not_an_open_lead",
      {
        change: (org) => {
          org.leads[0].tenant_id = OTHER_ORG;
        },
      },
    ],
    [
      "when the lead became a client",
      "not_an_open_lead",
      { recipient: resolved("client", ["c-1"]) },
    ],
    [
      "when the phone is another lead's",
      "not_an_open_lead",
      { draft: { ...DRAFT, lead_id: "lead-2" } },
    ],
    [
      "when a field is missing",
      "invalid_lead_message",
      { draft: { lead_id: LEAD } },
    ],
  ];
  for (const [name, error, { change, recipient, draft }] of cases) {
    await t.step(name, async () => {
      const org = salesOrg();
      change?.(org);
      const { result, sends } = await approve(org, recipient, draft);
      assertEquals(result, { sent: false, error });
      assertEquals(sends, []);
    });
  }
});

Deno.test("a message the agent started is checked again", async (t) => {
  const inbound = message("inbound", "היי", 5);
  const byPerson = message("outbound", "כאן רון", 5, { send_kind: "chat" });
  const cases: Array<
    [string, string, string | null, { lead?: Row; chat?: Row; now?: number }]
  > = [
    ["follow_up", "nothing changed", null, {}],
    ["follow_up", "the lead wrote", "conversation_started", { chat: inbound }],
    ["follow_up", "a person wrote", "conversation_started", { chat: byPerson }],
    [
      "follow_up",
      "a meeting was set",
      "lead_moved_on",
      { lead: { meeting_date: "2027-01-01" } },
    ],
    [
      "follow_up",
      "the stage changed",
      "lead_moved_on",
      { lead: { status: "won" } },
    ],
    ["follow_up", "night", "outside_sending_hours", { now: NIGHT }],
    ["first", "the lead wrote", "conversation_started", { chat: inbound }],
    ["first", "night", null, { now: NIGHT }],
    ["reply", "the lead wrote", null, { chat: inbound, now: NIGHT }],
  ];
  for (const [kind, name, error, { lead, chat, now = DAY }] of cases) {
    await t.step(`${kind}: ${name}`, async () => {
      const org = salesOrg();
      Object.assign(org.leads[0], lead);
      org.chat_messages.push(...(chat ? [chat] : []));
      const draft = { ...DRAFT, kind };
      const { result, sends } = await approve(org, undefined, draft, now);
      assertEquals([result.sent, result.error], [!error, error]);
      assertEquals(sends.length, error ? 0 : 1);
    });
  }
});

async function approve(
  tables: Record<string, Array<Row>>,
  recipient?: Row,
  draft: Json = DRAFT,
  now = DAY,
) {
  const { db } = leadWorld(tables, recipient);
  const net = outside();
  const result = await sendApprovedMessage(db, ORG, draft, net.fetch, now);
  return { result, sends: net.sends };
}
