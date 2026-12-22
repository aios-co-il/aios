import type { Database } from "../../_shared/database.types.ts";
import { inputText } from "./input-text.ts";
import { automationTrigger } from "./trigger-type.ts";
import {
  recordAttempt,
  toolInput,
  type ApprovalRun,
  type ToolInput,
} from "../run.ts";
import { loadTenantAutomation } from "./automation-mutations.ts";
import {
  buildFlowStepRows,
  findStepAgent,
  flowStepSpecs,
  type FlowStepInput,
} from "./flow-steps.ts";

/** Patches the automation's fields and, when steps are given, replaces its flow. */
export async function editAutomation(run: ApprovalRun): Promise<Response> {
  const inp = toolInput(run);
  return await recordAttempt(run, async () => {
    const steps = flowStepSpecs(Array.isArray(inp.steps) ? inp.steps : []);
    if (!steps) {
      throw new Error("invalid_steps");
    }

    const auto = await loadTenantAutomation(run, inp);
    const patch = automationPatch(inp);
    if (Object.keys(patch).length) {
      const { error } = await run.supabase
        .from("automations")
        .update(patch)
        .eq("id", inp.automation_id)
        .eq("tenant_id", run.row.tenant_id);
      if (error) {
        throw error;
      }
    }
    let stepsReplaced = 0;
    if (steps.length > 0) {
      stepsReplaced = await replaceFlowSteps(
        run,
        inp,
        steps,
        auto.trigger_type,
      );
    }
    return {
      automation_id: inp.automation_id,
      updated_fields: Object.keys(patch),
      steps_replaced: stepsReplaced,
    };
  });
}

/** Editable fields; the trigger's registered configuration remains opaque JSON on the wire. */
type AutomationPatch = {
  name?: string;
  description?: string;
  trigger_type?: Database["public"]["Enums"]["automation_trigger"];
  configuration?: object;
};

/** The automations columns the input changes. */
function automationPatch(inp: ToolInput): AutomationPatch {
  const patch: AutomationPatch = {};
  if (inp.name != null) {
    patch.name = String(inp.name);
  }
  if (inp.description != null) {
    patch.description = inputText(inp.description);
  }
  if (inp.trigger_type != null) {
    const trigger = automationTrigger(inp.trigger_type);
    if (!trigger) {
      throw new Error("invalid trigger_type");
    }
    patch.trigger_type = trigger;
  }
  if (inp.trigger_config && typeof inp.trigger_config === "object") {
    patch.configuration = inp.trigger_config;
  }
  return patch;
}

/** Replaces the flow's steps with the input's and marks it a flow; returns the row count. */
async function replaceFlowSteps(
  run: ApprovalRun,
  inp: ToolInput,
  steps: Array<FlowStepInput>,
  currentTriggerType: string | null,
): Promise<number> {
  const { supabase, row } = run;
  await supabase
    .from("automation_flow_steps")
    .delete()
    .eq("automation_id", inp.automation_id);
  const carmen = await findStepAgent(supabase, row.tenant_id);
  const triggerType =
    inp.trigger_type || currentTriggerType || "manual_command";
  const stepRows = buildFlowStepRows({
    automationId: inp.automation_id,
    tenantId: row.tenant_id,
    triggerType: String(triggerType),
    triggerConfig: inp.trigger_config,
    steps,
    agentId: carmen?.id || null,
  });
  const { error: sErr } = await supabase
    .from("automation_flow_steps")
    .insert(stepRows);
  if (sErr) {
    throw sErr;
  }
  await supabase
    .from("automations")
    .update({ is_flow: true })
    .eq("id", inp.automation_id);
  return stepRows.length;
}
