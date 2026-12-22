import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { withConsoleErrors } from "../testing/console-errors.ts";
import type { Row } from "../testing/fake-supabase-rows.ts";
import { MAX_REPLIES_TEN_MINUTES } from "./conversation.ts";
import { turn } from "./lead-turn.test-fixture.ts";
import {
  LEAD,
  LINE,
  NOW,
  ORG,
  OTHER_ORG,
  PHONE,
  salesOrg,
} from "./lead-world.test-fixture.ts";

Deno.test("while the org asks for approval", async (t) => {
  const org = salesOrg();
  // No row: the switch is on, as in every new org.
  org.tenant_agent_approval_settings = [];
  org.agent_approval_queue.push(
    draftRow("waiting"),
    draftRow("other-lead", { lead_id: "lead-2" }),
    draftRow("other-org", { lead_id: LEAD }, OTHER_ORG),
  );
  const { result, net } = await turn(org);

  await t.step("the reply waits in the queue and nothing is sent", () => {
    assertEquals(result, { handled: true, outcome: "active" });
    assertEquals(net.sends, []);
    const reply = messageRows(org).at(-1);
    assertEquals(
      [reply?.tenant_id, reply?.status, reply?.description, reply?.tool_input],
      [
        ORG,
        "pending",
        "שלום דנה",
        {
          kind: "reply",
          lead_id: LEAD,
          integration_id: LINE,
          phone: PHONE,
          message: "שלום דנה",
        },
      ],
    );
  });

  await t.step("and replaces only this lead's older draft", () => {
    assertEquals(
      messageRows(org).map((row) => row.status),
      ["expired", "pending", "pending", "pending"],
    );
  });

  await t.step(
    "a draft that cannot be queued leaves the older one",
    async () => {
      const full = salesOrg();
      full.tenant_agent_approval_settings = [];
      full.agent_approval_queue.push(draftRow("waiting"));
      const { result } = await withConsoleErrors(() =>
        turn(full, { failing: ["agent_approval_queue"] }),
      );
      assertEquals(result.result, { handled: true, outcome: "error" });
      assertEquals(
        messageRows(full).map((row) => row.status),
        ["pending"],
      );
    },
  );

  await t.step("past the reply limit it drafts no more", async () => {
    const busy = salesOrg();
    busy.tenant_agent_approval_settings = [];
    for (let i = 0; i < MAX_REPLIES_TEN_MINUTES; i++) {
      busy.agent_approval_queue.push(draftRow(`draft-${i}`));
    }
    const { net } = await turn(busy);
    assertEquals(net.prompts, []);
  });
});

Deno.test("an unreadable approval switch answers nothing", async () => {
  const org = salesOrg();
  org.tenant_agent_approval_settings.push({ tenant_id: ORG });
  await assertRejects(() => turn(org));
  assertEquals(messageRows(org), []);
});

Deno.test(
  "a status waits for approval, once, while the org asks for it",
  async () => {
    const org = salesOrg();
    org.tenant_agent_approval_settings = [];
    await turn(org);
    await turn(org);
    assertEquals(org.leads[0].status, "new");
    assertEquals(
      statusRows(org).map((row) => [
        row.tenant_id,
        row.tool_name,
        row.tool_input,
        row.status,
      ]),
      [
        [
          ORG,
          "update_lead_status",
          { lead_id: LEAD, status: "contacted" },
          "pending",
        ],
      ],
    );
  },
);

function messageRows(org: Record<string, Array<Row>>) {
  return org.agent_approval_queue.filter(
    (row) => row.tool_name === "send_lead_message",
  );
}

function statusRows(org: Record<string, Array<Row>>) {
  return org.agent_approval_queue.filter(
    (row) => row.tool_name === "update_lead_status",
  );
}

/** A reply that was drafted a minute ago and still waits. */
function draftRow(
  id: string,
  toolInput: Row = { lead_id: LEAD },
  tenantId = ORG,
): Row {
  return {
    id,
    tenant_id: tenantId,
    tool_name: "send_lead_message",
    tool_input: toolInput,
    context: { source: "lead_reply_message" },
    status: "pending",
    created_at: new Date(NOW - 60_000).toISOString(),
  };
}
