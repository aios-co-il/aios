import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing@1/bdd";
import { executorClient } from "../executors/executor-client.test-fixture.ts";
import type { LeadStatusRequest } from "../executors/lead-tools/lead-status-options.ts";
import { orgApprovalAnswer } from "./gate.ts";

const USER = "22222222-2222-4222-8222-222222222222";
const LEAD = "33333333-3333-4333-8333-333333333333";

/** An org with the switch on, one lead, one stage and one response status. */
const TABLES: Record<string, unknown> = {
  tenant_agent_approval_settings: { outbound_requires_approval: true },
  leads: { company_name: "Acme", contact_name: "דנה" },
  lead_pipeline_stages: [{ stage_key: "won", label: "נסגר" }],
  lead_statuses: [{ status_key: "not_relevant", label: "לא רלוונטי" }],
  agent_approval_queue: [],
};

/** Asks for a status change and returns the gate's answer and the rows it queued. */
async function ask(request: LeadStatusRequest) {
  const { calls, context } = executorClient(
    ({ method, url }) =>
      method === "POST"
        ? { id: "55555555-5555-4555-8555-555555555555" }
        : TABLES[new URL(url).pathname.split("/").at(-1) ?? ""],
    200,
    {
      name: "update_lead_status",
      surface: "whatsapp",
      actorUserId: USER,
      userId: USER,
      agentId: "agent",
    },
  );
  const answer = await orgApprovalAnswer(
    { lead_id: LEAD, ...request },
    context,
  );
  const queued = calls
    .filter((call) => call.method === "POST")
    .map((call) => call.body as Record<string, unknown>);
  return { answer, queued };
}

describe("a lead status change under the approval switch", () => {
  it("waits with the response status key, described by its label", async () => {
    const { answer, queued } = await ask({ response_status: "לא רלוונטי" });

    assertEquals(answer?.pending_approval, true);
    assertEquals(queued.length, 1);
    assertEquals(queued[0].title, "שינוי סטטוס הליד דנה ל-לא רלוונטי");
    assertEquals(queued[0].tool_input, {
      lead_id: LEAD,
      response_status: "not_relevant",
    });
  });

  it("does not queue a name the org does not have", async () => {
    const { answer, queued } = await ask({ status: "אין כזה" });

    assertEquals(queued, []);
    assertEquals(answer?.success, false);
    assertEquals(answer?.stages, [{ key: "won", label: "נסגר" }]);
  });
});
