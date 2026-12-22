import { assertEquals } from "jsr:@std/assert@1";
import { leadCreatedRequest } from "./request.ts";

const context = { tenantId: "tenant-1", depth: 0, chain: ["flow-a"] };

Deno.test(
  "a new lead starts lead_created one level deeper, in the same tenant",
  () => {
    const request = leadCreatedRequest(
      { lead_id: "lead-1" },
      { phone: "0501234567", full_name: "Dana" },
      context,
    );
    assertEquals(request, {
      trigger_type: "lead_created",
      tenant_id: "tenant-1",
      data: {
        phone: "0501234567",
        full_name: "Dana",
        id: "lead-1",
        lead_id: "lead-1",
      },
      _execution_depth: 1,
      _execution_chain: ["flow-a"],
    });
  },
);

Deno.test("the run's own bookkeeping stays out of the new run's data", () => {
  const nodeOutputs: Record<string, unknown> = {};
  const stepData = {
    phone: "0501234567",
    _node_outputs: nodeOutputs,
    previous_step_output: { x: 1 },
    agent_output: "text",
  };
  nodeOutputs.self = stepData;
  const request = leadCreatedRequest({ lead_id: "lead-1" }, stepData, context);
  assertEquals(request?.data, {
    phone: "0501234567",
    id: "lead-1",
    lead_id: "lead-1",
  });
  JSON.stringify(request);
});

Deno.test("an existing lead the step found starts nothing", () => {
  assertEquals(
    leadCreatedRequest({ lead_id: "lead-1", duplicate: true }, {}, context),
    null,
  );
});

Deno.test("no lead id starts nothing", () => {
  assertEquals(leadCreatedRequest({}, {}, context), null);
  assertEquals(leadCreatedRequest(null, {}, context), null);
});
