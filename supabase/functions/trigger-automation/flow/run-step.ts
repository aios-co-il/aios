import { runTriggerType } from "../run/run-context.ts";
import { runDelayNode } from "./delay-node.ts";
import { runControlNode } from "./run-control-node.ts";
import { runActionStep } from "./steps/action-step.ts";
import type { StepCall } from "./steps/types.ts";

/** A control node (IF, switch, merge, loop, code, error branch); false when the step is none. */
function runControl(call: StepCall): boolean {
  const { step, state } = call;
  const control = runControlNode({
    step,
    stepConfig: call.stepConfig,
    stepData: call.stepData,
    outEdges: call.outEdges,
    nodeOutputs: state.nodeOutputs,
    stepResults: state.stepResults,
  });
  if (!control) {
    return false;
  }
  state.nodeOutputs[step.id] = control.output;
  for (const targetId of control.skipped) {
    state.skippedNodes.add(targetId);
  }
  if (control.payloadPatch) {
    Object.assign(call.context.payloadData, control.payloadPatch);
  }
  if (control.previousOutput !== undefined) {
    state.previousStepOutput = control.previousOutput;
  }
  state.actionCount++;
  state.stepResults.push({
    step_id: step.id,
    action_type: step.step_type,
    success: control.success,
    response: control.response,
  });
  return true;
}

/** A delay node: pauses the run, or waits inline in a test. */
async function runDelay(call: StepCall, isTestRun: boolean) {
  const { context, automation, step, state } = call;
  const response = await runDelayNode({
    tenantId: context.tenantId,
    automationId: automation.id,
    stepId: step.id,
    entityKey: context.execution.entityKey,
    triggerType: runTriggerType(context, automation),
    payload: context.payloadData,
    config: call.stepConfig,
    isTestRun,
    outEdges: call.outEdges,
    skippedNodes: state.skippedNodes,
  });
  state.nodeOutputs[step.id] = call.stepData;
  state.actionCount++;
  state.stepResults.push({
    step_id: step.id,
    action_type: "delay",
    success: true,
    response,
  });
}

/** Runs one step and records its result; a failed step lets the flow go on. */
export async function runStep(call: StepCall, isTestRun: boolean) {
  const { step, state } = call;
  try {
    const effectiveActionType = step.action_type || step.step_type;
    if (runControl(call)) {
      return;
    }
    if (step.step_type === "delay") {
      await runDelay(call, isTestRun);
      return;
    }
    const outcome = await runActionStep(call, effectiveActionType);
    if (outcome.recorded) {
      return;
    }
    const stepResponse = outcome.response;
    // Store output for downstream nodes
    state.nodeOutputs[step.id] = {
      ...call.stepData,
      ...(stepResponse && typeof stepResponse === "object"
        ? stepResponse
        : { output: stepResponse }),
    };
    state.actionCount++;
    state.stepResults.push({
      step_id: step.id,
      action_type: effectiveActionType,
      success: true,
      response: stepResponse,
    });
  } catch (stepErr: any) {
    console.error(`Error in flow step ${step.id}:`, stepErr);
    state.nodeOutputs[step.id] = {
      ...call.context.payloadData,
      _error: stepErr.message,
    };
    state.stepResults.push({
      step_id: step.id,
      action_type: step.action_type,
      success: false,
      error: stepErr.message,
    });
  }
}
