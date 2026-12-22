import { assertEquals } from "jsr:@std/assert@1";
import { resolved } from "../client-send/fake-guard-db.ts";
import type { Json } from "../database.types.ts";
import type { Row } from "../testing/fake-supabase-rows.ts";
import { sendApprovedMessage } from "./approved-message.ts";
import { leadWorld } from "./lead-db.test-fixture.ts";
import {
  LEAD,
  LINE,
  ORG,
  OTHER_ORG,
  OWNER,
  PHONE,
  salesOrg,
} from "./lead-world.test-fixture.ts";
import { outside } from "./outside.test-fixture.ts";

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

async function approve(
  tables: Record<string, Array<Row>>,
  recipient?: Row,
  draft: Json = DRAFT,
) {
  const { db } = leadWorld(tables, recipient);
  const net = outside();
  const result = await sendApprovedMessage(db, ORG, draft, net.fetch);
  return { result, sends: net.sends };
}
