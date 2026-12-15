import { impliedStatusKind } from "../../_shared/automation-status/triggers.ts";
import { validateFlowTriggerConfig } from "../flow/trigger-match/validate-flow-trigger.ts";
import { ownOrShared } from "./trigger-automations.ts";

async function readFlowTriggerSteps(
  supabase: any,
  payload: any,
  sharedIds: Array<string>,
) {
  const triggerTypesToMatch =
    payload.trigger_type === "whatsapp_message_received"
      ? ["whatsapp_message_received", "carmen_whatsapp_session"]
      : [payload.trigger_type];
  const { data: flowTriggerSteps, error: flowError } = await ownOrShared(
    supabase
      .from("automation_flow_steps")
      .select("automation_id, configuration, tenant_id")
      .eq("step_type", "trigger")
      .in("action_type", triggerTypesToMatch),
    payload.tenant_id,
    sharedIds,
    "automation_id",
  );
  if (flowError) {
    console.error("Error fetching flow trigger steps:", flowError);
  }
  return flowTriggerSteps;
}

function matchingFlowIds(
  steps: Array<any>,
  payloadData: any,
  hasActiveCarmenSession: boolean,
): Array<string> {
  return steps
    .filter((step: any) => {
      const config = step.configuration || {};
      const validation = validateFlowTriggerConfig(
        config,
        {
          ...payloadData,
          status_kind:
            payloadData?.status_kind || impliedStatusKind(step.action_type),
        },
        hasActiveCarmenSession,
      );
      return validation.matches;
    })
    .map((s: any) => s.automation_id);
}

/**
 * Active flows whose trigger step accepts this event and that are not in
 * `automations` yet. Lookup errors are logged and find nothing.
 */
export async function findFlowAutomations(
  supabase: any,
  payload: any,
  payloadData: any,
  sharedIds: Array<string>,
  automations: Array<any>,
  hasActiveCarmenSession: boolean,
): Promise<Array<any>> {
  const steps = await readFlowTriggerSteps(supabase, payload, sharedIds);
  if (!steps || steps.length === 0) {
    return [];
  }
  const existingIds = new Set(automations.map((a: any) => a.id));
  const newFlowIds = matchingFlowIds(
    steps,
    payloadData,
    hasActiveCarmenSession,
  ).filter((id: string) => !existingIds.has(id));
  if (newFlowIds.length === 0) {
    return [];
  }
  const { data: flowAutomations, error: flowAutoError } = await supabase
    .from("automations")
    .select("*")
    .in("id", newFlowIds)
    .eq("active", true);
  if (flowAutoError) {
    console.error("Error fetching flow automations:", flowAutoError);
    return [];
  }
  return flowAutomations || [];
}
