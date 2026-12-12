import { prepareAgentRun } from "../../agent-run.ts";
import { callRunAiAgent } from "../../agent/call.ts";
import {
  isCarmenSessionFlow,
  skipCarmenAgentNode,
} from "../../agent/carmen-guard.ts";
import { buildFlowAgentRequest } from "../../agent/flow-request.ts";
import { saveAgentTurn } from "../../agent/session-history.ts";
import type { StepCall, StepOutcome } from "./types.ts";

/** Records a Carmen-session flow's agent node as skipped (Carmen answers there). */
function skipForCarmenSession(call: StepCall): StepOutcome {
  const { step, state, automation } = call;
  const skipped = skipCarmenAgentNode(
    step.id,
    call.outEdges,
    state.skippedNodes,
    automation.id,
  );
  state.nodeOutputs[step.id] = call.stepData;
  state.stepResults.push({
    step_id: step.id,
    action_type: "agent",
    success: true,
    response: skipped.stepResponse,
  });
  state.previousStepOutput = skipped.previousStepOutput;
  return { response: skipped.stepResponse, recorded: true };
}

/** Runs the step's agent as the run's caller; a step without an agent does nothing. */
export async function agentStep(call: StepCall): Promise<StepOutcome> {
  const { context, stepConfig, automation, state } = call;
  const agentId = stepConfig.agent_id;
  if (!agentId) {
    return { response: null };
  }
  if (isCarmenSessionFlow(call.flowSteps, automation)) {
    return skipForCarmenSession(call);
  }
  const { supabase, tenantId, payloadData } = context;
  const request = await buildFlowAgentRequest(supabase, {
    tenantId,
    automationId: automation.id,
    agentId,
    stepConfig,
    stepData: call.stepData,
    payloadData,
  });
  const agentRun = await prepareAgentRun(
    supabase,
    context.runCaller,
    { tenantId, agentId },
    request.body,
  );
  if ("refusal" in agentRun) {
    throw new Error(agentRun.refusal);
  }
  const response = await callRunAiAgent(agentRun);
  state.previousStepOutput = response;
  await saveAgentTurn(
    supabase,
    payloadData,
    request.carmenHistory,
    request.commandText,
    response,
  );
  return { response };
}
