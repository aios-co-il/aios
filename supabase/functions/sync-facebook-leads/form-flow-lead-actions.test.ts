import { assertEquals } from "jsr:@std/assert";

import {
  type FlowStep,
  unconditionalLeadActionSteps,
} from "./form-flow-lead-actions.ts";

/** A flow step with the fields the selection reads. */
function step(
  id: string,
  stepType: string,
  parentId: string | null,
  actionType: string | null = null,
): FlowStep {
  return {
    id,
    automation_id: "auto-1",
    step_type: stepType,
    action_type: actionType,
    parent_step_id: parentId,
    configuration: {},
  };
}

Deno.test("unconditionalLeadActionSteps", async (t) => {
  await t.step("keeps lead actions on the trigger's straight path", () => {
    const steps = [
      step("t", "trigger", null, "lead_created"),
      step("tag", "action", "t", "add_lead_tag"),
      step("msg", "action", "tag", "send_telegram"),
      step("agency", "action", "msg", "assign_agency"),
    ];

    const ids = unconditionalLeadActionSteps(steps).map((s) => s.id);

    assertEquals(ids, ["tag", "agency"]);
  });

  await t.step("skips lead actions behind a condition or switch", () => {
    const steps = [
      step("t", "trigger", null, "lead_created"),
      step("if", "condition", "t"),
      step("tag", "action", "if", "add_lead_tag"),
      step("sw", "switch", "t"),
      step("delay", "delay", "sw"),
      step("agency", "action", "delay", "assign_agency"),
    ];

    assertEquals(unconditionalLeadActionSteps(steps), []);
  });

  await t.step("keeps root lead actions and passes through delays", () => {
    const steps = [
      step("tag", "action", null, "add_lead_tag"),
      step("t", "trigger", null, "lead_created"),
      step("delay", "delay", "t"),
      step("agency", "action", "delay", "assign_agency"),
    ];

    const ids = unconditionalLeadActionSteps(steps).map((s) => s.id);

    assertEquals(ids, ["tag", "agency"]);
  });

  await t.step("skips a step whose parent is missing or cyclic", () => {
    const steps = [
      step("tag", "action", "gone", "add_lead_tag"),
      step("a", "action", "b", "assign_agency"),
      step("b", "action", "a", "send_telegram"),
    ];

    assertEquals(unconditionalLeadActionSteps(steps), []);
  });
});
