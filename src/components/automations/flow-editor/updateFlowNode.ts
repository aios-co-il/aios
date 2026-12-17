import type { FlowNodeData } from "../FlowNode";

/** Keep settings on ordinary edits and clear obsolete ones when the kind changes. */
export function updateFlowNode(
  node: FlowNodeData,
  updates: Partial<FlowNodeData>,
): FlowNodeData {
  const typeChanged =
    ("step_type" in updates && updates.step_type !== node.step_type) ||
    ("action_type" in updates && updates.action_type !== node.action_type);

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
