// Which steps of a Facebook form's flows run on a lead pulled from that form.
import {
  isLeadAction,
  type LeadActionType,
} from "../_shared/lead-actions/action-types.ts";

export interface FlowStep {
  id: string;
  automation_id: string;
  step_type: string;
  action_type: string | null;
  parent_step_id: string | null;
  configuration: unknown;
}

export type LeadActionStep = FlowStep & { action_type: LeadActionType };

/** Steps a lead action can sit behind and still run on every lead. */
const PASS_THROUGH_STEP_TYPES = new Set(["action", "delay"]);

/**
 * The lead-action steps under the form's own trigger with no condition,
 * switch or loop on the way: those would need the full flow engine to
 * decide, and steps under another trigger are not about this form.
 */
export function formLeadActionSteps(
  steps: Array<FlowStep>,
  formTriggerIds: ReadonlySet<string>,
): Array<LeadActionStep> {
  const byId = new Map(steps.map((s) => [s.id, s]));
  return steps.filter(
    (s): s is LeadActionStep =>
      isLeadAction(s.action_type) &&
      reachesFormTrigger(s, byId, formTriggerIds),
  );
}

/** Whether only actions and delays sit between the step and a form trigger. */
function reachesFormTrigger(
  step: FlowStep,
  byId: Map<string, FlowStep>,
  formTriggerIds: ReadonlySet<string>,
): boolean {
  const seen = new Set<string>();
  let parentId = step.parent_step_id;
  while (parentId && !seen.has(parentId)) {
    if (formTriggerIds.has(parentId)) {
      return true;
    }
    const parent = byId.get(parentId);
    if (!parent || !PASS_THROUGH_STEP_TYPES.has(parent.step_type)) {
      return false;
    }
    seen.add(parentId);
    parentId = parent.parent_step_id;
  }
  return false;
}
