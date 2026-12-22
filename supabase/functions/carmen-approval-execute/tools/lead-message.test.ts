import { assertEquals } from "jsr:@std/assert@1";
import { leadWorld } from "../../_shared/lead-agent/lead-db.test-fixture.ts";
import {
  LEAD,
  LINE,
  ORG,
  PHONE,
  salesOrg,
} from "../../_shared/lead-agent/lead-world.test-fixture.ts";
import type { Row } from "../../_shared/testing/fake-supabase-rows.ts";
import { withApproval } from "./input.test-fixture.ts";
import { sendLeadMessage } from "./lead-message.ts";

const NIGHT = new Date("2026-12-22T23:00:00+02:00");

Deno.test(
  "a follow-up approved at night stays in its org's queue",
  async () => {
    const { response, row } = await approve(salesOrg(), NIGHT);
    assertEquals(response.status, 409);
    assertEquals(await response.json(), { error: "outside_sending_hours" });
    assertEquals([row.status, row.approved_by], ["pending", null]);
  },
);

Deno.test("a follow-up to a lead who moved on is failed", async () => {
  const org = salesOrg();
  org.leads[0].status = "won";
  const { response, row } = await approve(org);
  assertEquals([response.status, row.status], [400, "failed"]);
});

/** Approves a follow-up waiting in ORG's queue; returns the answer and the row after it. */
async function approve(org: Record<string, Array<Row>>, at?: Date) {
  const toolInput = {
    kind: "follow_up",
    lead_id: LEAD,
    integration_id: LINE,
    phone: PHONE,
    message: "שלום דנה",
  };
  const row: Row = {
    id: "approval-1",
    tenant_id: ORG,
    status: "executing",
    approved_by: "owner-1",
  };
  org.agent_approval_queue.push(row);
  const { db } = leadWorld(org);
  const response = await withApproval(
    toolInput,
    (run) =>
      sendLeadMessage({
        ...run,
        supabase: db,
        row: { ...run.row, tenant_id: ORG },
      }),
    at,
  );
  return { response, row };
}
