import { stepsAfter } from "../delay-step.ts";
import {
  MAX_ACTIONS_PER_RUN,
  MAX_RUNTIME_SECONDS,
} from "../handler/safety-guards.ts";
import type { RunContext } from "../run/run-context.ts";
import { buildFlowGraph } from "./graph.ts";
import { runStep } from "./run-step.ts";
import type { FlowState } from "./steps/types.ts";

/** The failed result that stops a run past its time or action budget, else null. */
function limitReached(context: RunContext, state: FlowState) {
  const elapsedSeconds = (Date.now() - context.executionStartTime) / 1000;
  if (elapsedSeconds >= MAX_RUNTIME_SECONDS) {
    console.error(
      `🛑 SAFETY: Runtime limit (${MAX_RUNTIME_SECONDS}s) exceeded after ${elapsedSeconds.toFixed(1)}s. Stopping flow.`,
    );
    return "Runtime limit exceeded";
  }
  if (state.actionCount >= MAX_ACTIONS_PER_RUN) {
    console.error(
      `🛑 SAFETY: Max actions per run (${MAX_ACTIONS_PER_RUN}) reached. Stopping flow.`,
    );
    return "Max actions exceeded";
  }
  return null;
}

/**
 * The DAG flow engine: runs the steps in topological order (Kahn's
 * algorithm), with condition (IF), switch, merge, loop, code and error
 * branch nodes, and returns each step's result.
 */
export async function runFlowSteps(
  context: RunContext,
  automation: any,
  flowSteps: Array<any>,
  isTestRun: boolean,
) {
  const { stepMap, outEdges, topoOrder } = buildFlowGraph(flowSteps);
  const state: FlowState = {
    nodeOutputs: {},
    skippedNodes: new Set<string>(),
    stepResults: [],
    actionCount: 0,
    previousStepOutput: null,
    sentMessages: [],
  };
  // A resumed run executes only the steps after its delay step.
  const resumedSteps = context.resumeAfterStepId
    ? stepsAfter(outEdges, context.resumeAfterStepId)
    : null;

  for (const stepId of topoOrder) {
    const step = stepMap[stepId];
    if (!step) {
      continue;
    }
    const limit = limitReached(context, state);
    if (limit) {
      state.stepResults.push({
        step_id: step.id,
        action_type: step.action_type,
        success: false,
        error: limit,
      });
      break;
    }
    if (step.step_type === "trigger") {
      state.nodeOutputs[step.id] = context.payloadData;
      continue;
    }
    // Steps before the delay ran when the run started.
    if (resumedSteps && !resumedSteps.has(step.id)) {
      continue;
    }
    // Skip nodes on branches not taken
    if (state.skippedNodes.has(step.id)) {
      for (const edge of outEdges[step.id] || []) {
        state.skippedNodes.add(edge.targetId);
      }
      continue;
    }
    const stepConfig = step.configuration || {};
    const previous = state.previousStepOutput;
    // Each step sees the payload and the latest parent output.
    const stepData: Record<string, any> = {
      ...context.payloadData,
      previous_step_output: previous,
      agent_output: previous?.output || previous,
      _node_outputs: state.nodeOutputs,
    };
    const call = {
      context,
      automation,
      step,
      stepConfig,
      stepData,
      flowSteps,
      outEdges,
      state,
    };
    await runStep(call, isTestRun);
  }
  return state.stepResults;
}
