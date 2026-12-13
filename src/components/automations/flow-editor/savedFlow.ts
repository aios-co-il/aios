import type { FlowNodeData } from "../FlowNode";
import { flowEdge, savedSourceHandle } from "./flowEdges";
import type { FlowEditorEdge, OnInsert } from "./types";

type StepConfiguration = FlowNodeData["configuration"];

/** A saved step row as read from automation_flow_steps. */
export interface SavedStep {
  id: string;
  step_type: string;
  action_type?: string | null;
  label?: string | null;
  configuration: unknown;
  position_x: unknown;
  position_y: unknown;
  sort_order: number | null;
  parent_step_id: string | null;
  condition_branch: string | null;
}

/** Step configuration as an object; legacy rows may hold a JSON string. */
export function normalizeStepConfiguration(config: unknown): StepConfiguration {
  if (config && typeof config === "object" && !Array.isArray(config)) {
    return config as StepConfiguration;
  }
  if (typeof config === "string") {
    try {
      const parsed = JSON.parse(config);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as StepConfiguration;
      }
    } catch {
      // ignore malformed JSON from legacy/AI-created steps
    }
  }
  return {};
}

function toNodeData(s: SavedStep): FlowNodeData {
  const configuration = normalizeStepConfiguration(s.configuration);
  return {
    id: s.id,
    step_type: s.step_type as FlowNodeData["step_type"],
    action_type: s.action_type as string | undefined,
    label: s.label as string | undefined,
    configuration,
    position_x: Number.isFinite(s.position_x) ? (s.position_x as number) : 400,
    position_y: Number.isFinite(s.position_y) ? (s.position_y as number) : 80,
    sort_order: s.sort_order ?? 0,
    parent_step_id: s.parent_step_id,
    condition_branch: s.condition_branch,
    switch_branches: configuration.switch_branches,
  };
}

/** Editor nodes and edges for saved steps; edges follow parent_step_id + branch. */
export function savedStepsToFlow(steps: Array<SavedStep>, onInsert: OnInsert) {
  const dataMap: Record<string, FlowNodeData> = {};
  const edges: Array<FlowEditorEdge> = [];
  steps.forEach((s) => {
    dataMap[s.id] = toNodeData(s);
  });
  steps.forEach((s) => {
    if (!s.parent_step_id) {
      return;
    }
    const parent = dataMap[s.parent_step_id];
    if (!parent) {
      return;
    }
    const handle = savedSourceHandle(parent, s.condition_branch);
    edges.push(flowEdge(s.parent_step_id, s.id, handle, onInsert));
  });
  return { dataMap, edges };
}
