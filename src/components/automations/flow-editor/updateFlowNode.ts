import type { FlowNodeData } from "../FlowNode";

/** Keep settings on ordinary edits and clear obsolete ones when the kind changes. */
export function updateFlowNode(
  node: FlowNodeData,
  updates: Partial<FlowNodeData>,
): FlowNodeData {
  const typeChanged =
    (updates.step_type !== undefined && updates.step_type !== node.step_type) ||
    (updates.action_type !== undefined &&
      updates.action_type !== node.action_type);

  if (typeChanged) {
    return Object.assign(
      {
        ...node,
        ...updates,
        configuration: updates.configuration ?? {},
        switch_branches: updates.switch_branches,
      },
      { stored_configuration: undefined, configuration_patch: undefined },
    );
  }
  return { ...node, ...updates };
}
