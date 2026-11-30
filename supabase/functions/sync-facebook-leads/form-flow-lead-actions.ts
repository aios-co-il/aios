// Leads this sync pulls from a Facebook form get the lead actions (tags,
// agency) of the active flows that form triggers. Only those actions run:
// the rest of the flow (messages, alerts) stays off for pulled leads, so an
// old lead never triggers a notification replay.
import type { DbClient } from "../_shared/supabase-clients.ts";
import {
  executeLeadAction,
  type LeadActionResult,
} from "../_shared/lead-actions/execute.ts";
import {
  type FlowStep,
  formLeadActionSteps,
  type LeadActionStep,
} from "./form-lead-steps.ts";

export interface FlowLeadActionOutcome {
  automation_id: string;
  step_id: string;
  result?: LeadActionResult;
  error?: string;
}

/** The lead-action steps of the tenant's active flows this form triggers. */
export async function loadFormLeadActionSteps(
  db: DbClient,
  tenantId: string,
  formId: string,
): Promise<Array<LeadActionStep>> {
  const { steps, formTriggerIds } = await loadFormFlowSteps(
    db,
    tenantId,
    formId,
  );
  return formLeadActionSteps(steps, formTriggerIds);
}

/** Runs the given lead-action steps on one newly pulled lead. */
export async function applyLeadActionSteps(
  db: DbClient,
  tenantId: string,
  steps: Array<LeadActionStep>,
  leadId: string,
): Promise<Array<FlowLeadActionOutcome>> {
  const outcomes: Array<FlowLeadActionOutcome> = [];

  for (const step of steps) {
    const outcome: FlowLeadActionOutcome = {
      automation_id: step.automation_id,
      step_id: step.id,
    };
    try {
      outcome.result = await executeLeadAction(
        db,
        tenantId,
        step.action_type,
        configObject(step.configuration),
        { lead_id: leadId },
        "lead_created",
      );
    } catch (err) {
      outcome.error = err instanceof Error ? err.message : String(err);
      console.error(
        `[sync-facebook-leads] lead action ${step.id} failed for lead ${leadId}:`,
        outcome.error,
      );
    }
    outcomes.push(outcome);
  }
  return outcomes;
}

/** All steps of the tenant's active flows this form triggers, and those triggers. */
async function loadFormFlowSteps(
  db: DbClient,
  tenantId: string,
  formId: string,
): Promise<{ steps: Array<FlowStep>; formTriggerIds: Set<string> }> {
  const none = { steps: [], formTriggerIds: new Set<string>() };
  const { data: triggers, error: triggerError } = await db
    .from("automation_flow_steps")
    .select("id, automation_id")
    .eq("tenant_id", tenantId)
    .eq("step_type", "trigger")
    .eq("configuration->>facebook_form_id", formId);
  if (triggerError) {
    throw new Error(`Flow trigger lookup failed: ${triggerError.message}`);
  }
  if (!triggers?.length) {
    return none;
  }

  const { data: active, error: activeError } = await db
    .from("automations")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("active", true)
    .in("id", [...new Set(triggers.map((t) => t.automation_id))]);
  if (activeError) {
    throw new Error(`Flow lookup failed: ${activeError.message}`);
  }
  const automationIds = (active ?? []).map((a) => a.id);
  if (automationIds.length === 0) {
    return none;
  }

  const { data: steps, error: stepsError } = await db
    .from("automation_flow_steps")
    .select(
      "id, automation_id, step_type, action_type, parent_step_id, configuration",
    )
    .eq("tenant_id", tenantId)
    .in("automation_id", automationIds)
    .order("sort_order", { ascending: true });
  if (stepsError) {
    throw new Error(`Flow steps lookup failed: ${stepsError.message}`);
  }
  return {
    steps: steps ?? [],
    formTriggerIds: new Set(
      triggers
        .filter((t) => automationIds.includes(t.automation_id))
        .map((t) => t.id),
    ),
  };
}

/** A step's stored configuration as an object. */
function configObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
