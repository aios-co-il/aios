import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { resolved } from "../client-send/fake-guard-db.ts";
import { withConsoleErrors } from "../testing/console-errors.ts";
import type { Row } from "../testing/fake-supabase-rows.ts";
import { sendFirstMessage } from "./first-message.ts";
import { firstMessageText, MAX_FIRST_MESSAGES_HOUR } from "./greeting.ts";
import {
  AGENT,
  LEAD,
  LINE,
  message,
  NOW,
  ORG,
  OTHER_ORG,
  PHONE,
  salesOrg,
} from "./lead-world.test-fixture.ts";
import { leadWorld } from "./lead-db.test-fixture.ts";
import { outside } from "./outside.test-fixture.ts";

const TEXT = "היי דנה, תודה שפנית!";

Deno.test(
  "sendFirstMessage writes to a new lead once, from the org's line",
  async () => {
    const org = salesOrg();
    const first = await greet(org);
    const second = await greet(org);
    assertEquals([first.result, second.result], ["sent", "already_greeted"]);
    assertEquals(
      first.sends.map((send) => [
        send.integrationId,
        send.phoneNumber,
        send.message,
      ]),
      [[LINE, PHONE, TEXT]],
    );
    assertEquals(second.sends, []);
  },
);

Deno.test(
  "two events for one lead at the same moment send one message",
  async () => {
    const org = salesOrg();
    const both = await Promise.all([greet(org), greet(org)]);
    assertEquals(both.flatMap((run) => run.sends).length, 1);
  },
);

Deno.test(
  "while the org asks for approval the message waits in its queue",
  async () => {
    const org = salesOrg();
    // No row: the switch is on, as in every new org.
    org.tenant_agent_approval_settings = [];
    const { result, sends } = await greet(org);
    assertEquals(result, "queued");
    assertEquals(sends, []);
    assertEquals(
      org.agent_approval_queue.map((row) => [
        row.tenant_id,
        row.agent_id,
        row.action_type,
        row.tool_name,
        row.tool_input,
        row.description,
        row.status,
        row.requested_by,
      ]),
      [
        [
          ORG,
          AGENT,
          "agent_direct_tool",
          "send_lead_message",
          {
            kind: "first",
            lead_id: LEAD,
            integration_id: LINE,
            phone: PHONE,
            message: TEXT,
          },
          TEXT,
          "pending",
          null,
        ],
      ],
    );
  },
);

Deno.test("sendFirstMessage sends nothing", async (t) => {
  const refused: Array<
    [string, string, (org: Record<string, Array<Row>>) => void, Row?]
  > = [
    [
      "for a lead of another org",
      "not_an_open_lead",
      (org) => {
        org.leads[0].tenant_id = OTHER_ORG;
      },
    ],
    [
      "for a lead with no phone",
      "not_an_open_lead",
      (org) => {
        org.leads[0].phone = null;
      },
    ],
    [
      "for a phone that is a client's",
      "not_an_open_lead",
      () => {},
      resolved("client", ["c-1"]),
    ],
    [
      "for an old lead",
      "old_lead",
      (org) => {
        org.leads[0].created_at = new Date(
          NOW - 25 * 60 * 60_000,
        ).toISOString();
      },
    ],
    [
      "when they already talk",
      "already_talking",
      (org) => {
        org.chat_messages.push(message("inbound", "היי", 5));
      },
    ],
    [
      "past the hourly limit",
      "hourly_limit",
      (org) => {
        for (let i = 0; i < MAX_FIRST_MESSAGES_HOUR; i++) {
          org.leads.push({
            id: `lead-${i}`,
            tenant_id: ORG,
            agent_first_message_at: new Date(NOW - 60_000).toISOString(),
          });
        }
      },
    ],
    [
      "when the automation is off",
      "off",
      (org) => {
        org.automations[0].active = false;
      },
    ],
    [
      "when its line belongs to another org",
      "off",
      (org) => {
        org.tenant_integrations[0].tenant_id = OTHER_ORG;
      },
    ],
    [
      "when its line is not a gateway line",
      "off",
      (org) => {
        org.tenant_integrations[0].integration_type = "green_api";
      },
    ],
  ];
  for (const [name, reason, change, recipient] of refused) {
    await t.step(name, async () => {
      const org = salesOrg();
      change(org);
      const { result, sends } = await greet(org, recipient);
      assertEquals([result, sends], [reason, []]);
      assertEquals(org.leads[0].agent_first_message_at, null);
    });
  }
});

Deno.test("a send that failed is logged and not tried again", async () => {
  const org = salesOrg();
  const { db } = leadWorld(org);
  function refuse() {
    return Promise.resolve(
      Response.json({ error: "line down" }, { status: 500 }),
    );
  }
  const { result } = await withConsoleErrors(() =>
    sendFirstMessage(db, { tenantId: ORG, leadId: LEAD }, refuse, NOW),
  );
  assertEquals(result, "failed");
  assertEquals(org.automation_logs[0].error_message, "line down");
  assertEquals((await greet(org)).result, "already_greeted");
});

Deno.test(
  "an unreadable approval switch throws and sends nothing",
  async () => {
    const org = salesOrg();
    org.tenant_agent_approval_settings.push({ tenant_id: ORG });
    const { db } = leadWorld(org);
    const net = outside();
    await assertRejects(() =>
      sendFirstMessage(db, { tenantId: ORG, leadId: LEAD }, net.fetch, NOW),
    );
    assertEquals(net.sends, []);
  },
);

Deno.test("firstMessageText", () => {
  assertEquals(
    firstMessageText("היי {{name}}, שלום", " דנה כהן"),
    "היי דנה, שלום",
  );
  assertEquals(firstMessageText("היי {{ name }}, שלום", null), "היי, שלום");
  assertEquals(firstMessageText("היי {{name}}", "$& X"), "היי $&");
});

async function greet(tables: Record<string, Array<Row>>, recipient?: Row) {
  const { db } = leadWorld(tables, recipient);
  const net = outside();
  const event = { tenantId: ORG, leadId: LEAD };
  const result = await sendFirstMessage(db, event, net.fetch, NOW);
  return { result, sends: net.sends };
}
