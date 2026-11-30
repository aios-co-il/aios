// Leads this sync pulls from a Facebook form get the lead actions (tags,
// agency) of the active flows that form triggers. Only those actions run:
// the rest of the flow (messages, alerts) stays off for pulled leads, so an
// old lead never triggers a notification replay.
import type { DbClient } from "../_shared/supabase-clients.ts";
import { isLeadAction } from "../_shared/lead-actions/action-types.ts";
import {
  executeLeadAction,
  type LeadActionResult,
} from "../_shared/lead-actions/execute.ts";

export interface FlowStep {
  id: string;
  automation_id: string;
  step_type: string;
  action_type: string | null;
  parent_step_id: string | null;
  configuration: unknown;
}

export interface FlowLeadActionOutcome {
  automation_id: string;
  step_id: string;
  result?: LeadActionResult;
  error?: string;
}

/** Steps a lead action can sit behind and still run on every lead. */
const UNCONDITIONAL_STEP_TYPES = new Set(["trigger", "action", "delay"]);

/** Runs the form's flow lead actions on one newly pulled lead. */
export async function applyFormFlowLeadActions(
  db: DbClient,
  tenantId: string,
  formId: string,
  leadId: string,
): Promise<Array<FlowLeadActionOutcome>> {
  const steps = await loadFormFlowSteps(db, tenantId, formId);
  const outcomes: Array<FlowLeadActionOutcome> = [];

  for (const step of unconditionalLeadActionSteps(steps)) {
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

/**
 * The lead-action steps whose path from the trigger passes no condition,
 * switch or loop: those would need the full flow engine to decide, so they
 * are left to leads that run the whole flow.
 */
export function unconditionalLeadActionSteps(
  steps: Array<FlowStep>,
): Array<FlowStep & { action_type: "add_lead_tag" | "assign_agency" }> {
  const byId = new Map(steps.map((s) => [s.id, s]));
  return steps.filter(
    (s): s is FlowStep & { action_type: "add_lead_tag" | "assign_agency" } =>
      isLeadAction(s.action_type) && runsOnEveryLead(s, byId),
  );
}

/** Whether no condition, switch or loop sits between the step and its root. */
function runsOnEveryLead(step: FlowStep, byId: Map<string, FlowStep>): boolean {
  const seen = new Set<string>();
  let parentId = step.parent_step_id;
  while (parentId) {
    const parent = byId.get(parentId);
    if (!parent || seen.has(parentId)) {
      return false;
    }
    if (!UNCONDITIONAL_STEP_TYPES.has(parent.step_type)) {
      return false;
    }
    seen.add(parentId);
    parentId = parent.parent_step_id;
  }
  // A root step runs on every execution, as in trigger-automation.
  return true;
}

/** All steps of the tenant's active flows triggered by this Facebook form. */
async function loadFormFlowSteps(
  db: DbClient,
  tenantId: string,
  formId: string,
): Promise<Array<FlowStep>> {
  const { data: triggers, error: triggerError } = await db
    .from("automation_flow_steps")
    .select("automation_id")
    .eq("tenant_id", tenantId)
    .eq("step_type", "trigger")
    .eq("configuration->>facebook_form_id", formId);
  if (triggerError) {
    throw new Error(`Flow trigger lookup failed: ${triggerError.message}`);
  }
  const candidateIds = [
    ...new Set((triggers ?? []).map((t) => t.automation_id)),
  ];
  if (candidateIds.length === 0) {
    return [];
  }

  const { data: active, error: activeError } = await db
    .from("automations")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("active", true)
    .in("id", candidateIds);
  if (activeError) {
    throw new Error(`Flow lookup failed: ${activeError.message}`);
  }
  const automationIds = (active ?? []).map((a) => a.id);
  if (automationIds.length === 0) {
    return [];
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
  return steps ?? [];
}

/** A step's stored configuration as an object. */
function configObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
