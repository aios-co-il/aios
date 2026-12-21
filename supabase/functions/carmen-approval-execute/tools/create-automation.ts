import { textOr } from "./input-text.ts";
import { automationTrigger } from "./trigger-type.ts";
import {
  recordOutcome,
  refuseInput,
  toolInput,
  type ApprovalRun,
} from "../run.ts";
import {
  buildFlowStepRows,
  findStepAgent,
  flowStepSpecs,
} from "./flow-steps.ts";

/** Carmen authoring: builds a (disabled) flow automation from the approved spec. */
export async function createAutomation(run: ApprovalRun): Promise<Response> {
  const { supabase, row } = run;
  const spec = toolInput(run);
  const steps = flowStepSpecs(Array.isArray(spec.steps) ? spec.steps : []);
  if (!steps) {
    return await refuseInput(run, "invalid_steps");
  }

  if (!spec.name || !spec.trigger_type || steps.length === 0) {
    return await refuseInput(run, "invalid_spec");
  }
  const triggerType = automationTrigger(spec.trigger_type);
  if (!triggerType) {
    return await refuseInput(run, "invalid_trigger_type");
  }
  const carmen = await findStepAgent(supabase, row.tenant_id);

  const { data: automation, error: aErr } = await supabase
    .from("automations")
    .insert({
      name: String(spec.name),
      description: textOr(spec.description, null),
      tenant_id: row.tenant_id,
      trigger_type: triggerType,
      action_type: "notification",
      configuration: spec.trigger_config || {},
      is_flow: true,
      active: false,
    })
    .select("id")
    .single();
  if (aErr || !automation) {
    return await refuseInput(run, aErr?.message || "automation_insert_failed");
  }

  const stepRows = buildFlowStepRows({
    automationId: automation.id,
    tenantId: row.tenant_id,
    triggerType: String(spec.trigger_type),
    triggerConfig: spec.trigger_config,
    steps,
    agentId: carmen?.id || null,
  });
  const { error: sErr } = await supabase
    .from("automation_flow_steps")
    .insert(stepRows);
  const result = sErr
    ? { error: sErr.message, automation_id: automation.id }
    : {
        automation_id: automation.id,
        steps: stepRows.length,
        active: false,
      };
  return await recordOutcome(run, !sErr, result);
}
