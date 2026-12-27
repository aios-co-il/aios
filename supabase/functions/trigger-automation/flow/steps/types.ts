import type { SentMessage } from "../../../_shared/broadcast/mailing-actions/sent-message.ts";
import type { RunContext } from "../../run/run-context.ts";
import type { StepEdge } from "../graph.ts";

/** What the steps of one flow run share as it goes. */
export type FlowState = {
  /** Per-node output store, read by later nodes as `_node_outputs`. */
  nodeOutputs: Record<string, any>;
  /** Nodes on branches not taken. */
  skippedNodes: Set<string>;
  stepResults: Array<any>;
  actionCount: number;
  /** The last action's output, which text placeholders of later steps use. */
  previousStepOutput: any;
  /** Messages queued to the contact since the run started or resumed. */
  sentMessages: Array<SentMessage>;
};

/** One action step about to run. */
export type StepCall = {
  context: RunContext;
  automation: any;
  step: any;
  stepConfig: any;
  stepData: Record<string, any>;
  flowSteps: Array<any>;
  outEdges: Record<string, Array<StepEdge>>;
  state: FlowState;
};

/**
 * The step's response; the step itself sets `state.previousStepOutput`.
 * `recorded` means the step already stored its own result and counts no
 * action.
 */
export type StepOutcome = { response: any; recorded?: boolean };
