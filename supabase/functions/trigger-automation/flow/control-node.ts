import type { StepEdge } from "./graph.ts";

/** The run state a control node reads; it never writes it. */
export type ControlNodeInput = {
  step: any;
  stepConfig: any;
  stepData: Record<string, any>;
  outEdges: Record<string, Array<StepEdge>>;
  nodeOutputs: Record<string, any>;
  stepResults: Array<any>;
};

/**
 * What a control node (IF, switch, merge, loop, code, error branch) decided.
 * The flow loop applies it: `output` becomes the node's output, `skipped`
 * child steps are cut, `payloadPatch` is merged into the payload, and
 * `previousOutput`, when set, feeds the next action step.
 */
export type ControlNodeResult = {
  response: any;
  success: boolean;
  output: Record<string, any>;
  skipped: Array<string>;
  payloadPatch?: Record<string, any>;
  previousOutput?: any;
};

/** The ids of the step's children reached through a handle `cut` selects. */
export function childrenWhere(
  input: ControlNodeInput,
  cut: (handle: string | null) => boolean,
): Array<string> {
  return (input.outEdges[input.step.id] || [])
    .filter((edge) => cut(edge.sourceHandle))
    .map((edge) => edge.targetId);
}
