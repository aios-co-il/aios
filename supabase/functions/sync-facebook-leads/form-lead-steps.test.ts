import { assertEquals } from "jsr:@std/assert";

import { type FlowStep, formLeadActionSteps } from "./form-lead-steps.ts";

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

const FORM_TRIGGER = new Set(["t"]);

Deno.test("formLeadActionSteps", async (t) => {
  await t.step("keeps lead actions on the form trigger's straight path", () => {
    const steps = [
      step("t", "trigger", null, "lead_created"),
      step("tag", "action", "t", "add_lead_tag"),
      step("msg", "action", "tag", "send_telegram"),
      step("delay", "delay", "msg"),
      step("agency", "action", "delay", "assign_agency"),
    ];

    const ids = formLeadActionSteps(steps, FORM_TRIGGER).map((s) => s.id);

    assertEquals(ids, ["tag", "agency"]);
  });

  await t.step("skips lead actions behind a condition or switch", () => {
    const steps = [
      step("t", "trigger", null, "lead_created"),
      step("if", "condition", "t"),
      step("tag", "action", "if", "add_lead_tag"),
      step("sw", "switch", "t"),
      step("agency", "action", "sw", "assign_agency"),
    ];

    assertEquals(formLeadActionSteps(steps, FORM_TRIGGER), []);
  });

  await t.step("skips lead actions under another trigger or no trigger", () => {
    const steps = [
      step("t", "trigger", null, "lead_created"),
      step("other", "trigger", null, "lead_status_changed"),
      step("tag", "action", "other", "add_lead_tag"),
      step("agency", "action", null, "assign_agency"),
    ];

    assertEquals(formLeadActionSteps(steps, FORM_TRIGGER), []);
  });

  await t.step("skips a step whose parent is missing or cyclic", () => {
    const steps = [
      step("tag", "action", "gone", "add_lead_tag"),
      step("a", "action", "b", "assign_agency"),
      step("b", "action", "a", "send_telegram"),
    ];

    assertEquals(formLeadActionSteps(steps, FORM_TRIGGER), []);
  });
});
