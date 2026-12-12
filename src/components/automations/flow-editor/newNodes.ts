import type { FlowNodeData } from "../FlowNode";

type StepType = FlowNodeData["step_type"];
const DEFAULT_BRANCH = "ברירת מחדל";

/** A blank trigger at a position; the user picks its kind. */
export function blankTrigger(
  id: string,
  position_x: number,
  position_y: number,
  sort_order: number,
): FlowNodeData {
  return {
    id,
    step_type: "trigger",
    action_type: undefined,
    label: undefined,
    configuration: {},
    position_x,
    position_y,
    sort_order,
    parent_step_id: null,
    condition_branch: null,
  };
}

/** A new step dropped between `source` and `target`. */
export function insertedStep(
  id: string,
  stepType: StepType,
  source: FlowNodeData,
  target: FlowNodeData,
): FlowNodeData {
  const isSwitch = stepType === "switch";
  return {
    id,
    step_type: stepType,
    action_type: undefined,
    label: undefined,
    configuration: isSwitch ? { switch_branches: [DEFAULT_BRANCH] } : {},
    position_x: (source.position_x + target.position_x) / 2,
    position_y: (source.position_y + target.position_y) / 2,
    sort_order: source.sort_order + 1,
    parent_step_id: source.id,
    condition_branch: target.condition_branch,
    switch_branches: isSwitch ? [DEFAULT_BRANCH] : undefined,
  };
}

/** A new step appended under `last` (or at the top of an empty flow). */
export function appendedStep(
  id: string,
  stepType: StepType,
  last: FlowNodeData | undefined,
  count: number,
): FlowNodeData {
  const isSwitch = stepType === "switch";
  return {
    id,
    step_type: stepType,
    action_type: undefined,
    label: undefined,
    configuration: isSwitch
      ? { switch_branches: [DEFAULT_BRANCH] }
      : stepType === "merge"
        ? { input_count: 2 }
        : {},
    position_x: last ? last.position_x : 400,
    position_y: last ? last.position_y + 160 : 240,
    sort_order: count,
    parent_step_id: last?.id || null,
    condition_branch: null,
    switch_branches: isSwitch ? [DEFAULT_BRANCH] : undefined,
  };
}
