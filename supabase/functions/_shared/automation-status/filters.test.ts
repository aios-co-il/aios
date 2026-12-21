import { assertEquals } from "jsr:@std/assert@1";
import { validateFlowTriggerConfig } from "../../trigger-automation/flow/trigger-match/validate-flow-trigger.ts";

Deno.test("flow triggers compare legacy numeric and string status ids", () => {
  assertEquals(
    validateFlowTriggerConfig({ filter_status: 7 }, { new_status: "7" })
      .matches,
    true,
  );
  assertEquals(
    validateFlowTriggerConfig({ filter_status: "7" }, { new_status: 7 })
      .matches,
    true,
  );
});

Deno.test(
  "zero is an explicit scalar status filter rather than no filter",
  () => {
    assertEquals(
      validateFlowTriggerConfig({ filter_status: 0 }, { new_status: "other" })
        .matches,
      false,
    );
    assertEquals(
      validateFlowTriggerConfig({ filter_status: "0" }, { new_status: 0 })
        .matches,
      true,
    );
  },
);

Deno.test(
  "numeric matching still respects status kinds and leaves the payload intact",
  () => {
    const data = { new_status: 7, status_kind: "response_status" };

    assertEquals(
      validateFlowTriggerConfig(
        { filter_status: "7", filter_status_kind: "pipeline_stage" },
        data,
      ).matches,
      false,
    );
    assertEquals(data.new_status, 7);
  },
);
