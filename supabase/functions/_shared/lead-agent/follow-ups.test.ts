import { assertEquals } from "jsr:@std/assert@1";
import { resolved } from "../client-send/fake-guard-db.ts";
import type { Row } from "../testing/fake-supabase-rows.ts";
import {
  LEAD,
  LINE,
  message,
  NOW,
  ORG,
  OTHER_ORG,
  PHONE,
} from "./lead-world.test-fixture.ts";
import { run, silentOrg } from "./timed-world.test-fixture.ts";

const FIRST_TEXT = "דנה, רק מוודא שההודעה הגיעה";
const DAY = 24 * 60;

Deno.test(
  "a silent lead gets the hour follow-up once, from the org's line",
  async () => {
    const org = silentOrg(61);
    const both = await Promise.all([run(org), run(org)]);
    const sends = both.flatMap((one) => one.sends);
    assertEquals(
      sends.map((send) => [
        send.tenantId,
        send.integrationId,
        send.phoneNumber,
        send.message,
      ]),
      [[ORG, LINE, PHONE, FIRST_TEXT]],
    );
    assertEquals(org.leads[0].agent_follow_up_step, 1);
    assertEquals((await run(org)).sends, []);
  },
);

Deno.test("after a day the next text goes out", async () => {
  const org = silentOrg(DAY + 5);
  org.leads[0].agent_follow_up_step = 1;
  org.leads[0].status = "contacted";
  assertEquals((await run(org)).texts, ["היי דנה, מתי נוח לדבר?"]);
});

Deno.test("with the approval switch on a follow-up waits", async () => {
  const org = silentOrg(61);
  org.tenant_agent_approval_settings = [];
  const { followUps, sends } = await run(org);
  assertEquals([followUps, sends], [1, []]);
  assertEquals(
    org.agent_approval_queue.map((row) => [
      row.tenant_id,
      row.tool_name,
      row.tool_input,
      row.status,
    ]),
    [
      [
        ORG,
        "send_lead_message",
        {
          lead_id: LEAD,
          integration_id: LINE,
          phone: PHONE,
          message: FIRST_TEXT,
        },
        "pending",
      ],
    ],
  );
});

Deno.test("no follow-up, and none later, once", async (t) => {
  const over: Array<[string, Row]> = [
    ["the lead answered", message("inbound", "היי", 30)],
    ["the lead sent a picture", message("inbound", "", 30)],
    [
      "a person wrote",
      message("outbound", "כאן רון", 30, { send_kind: "chat" }),
    ],
  ];
  for (const [name, row] of over) {
    await t.step(name, async () => {
      const org = silentOrg(61);
      org.chat_messages.push(row);
      assertEquals((await run(org)).sends, []);
      assertEquals(org.leads[0].agent_follow_up_step, 3);
    });
  }
});

Deno.test("no follow-up", async (t) => {
  const cases: Array<
    [string, (org: Record<string, Array<Row>>) => void, Row?]
  > = [
    [
      "while the first message still waits for approval",
      (org) => {
        org.chat_messages = [];
      },
    ],
    ["to another org's lead", (org) => setLead(org, "tenant_id", OTHER_ORG)],
    ["to an archived lead", (org) => setLead(org, "archived_at", "2026-01-01")],
    ["to a lead with a meeting", (org) => setLead(org, "meeting_date", "2027")],
    ["to a lead moved to another stage", (org) => setLead(org, "status", "x")],
    ["to a not relevant lead", (org) => setLead(org, "response_status", "nr")],
    ["to a client", () => {}, resolved("client", ["c-1"])],
    [
      "when the automation is off",
      (org) => {
        org.automations[0].active = false;
      },
    ],
  ];
  for (const [name, change, recipient] of cases) {
    await t.step(name, async () => {
      const org = silentOrg(61);
      change(org);
      assertEquals((await run(org, NOW, recipient)).sends, []);
      assertEquals(org.leads[0].agent_follow_up_step, 0);
    });
  }
});

function setLead(org: Record<string, Array<Row>>, key: string, value: string) {
  org.leads[0][key] = value;
}
