import { skipLogMessage } from "../../_shared/automations/skipped-run-log.ts";
import type { FacebookLeadClaim } from "../run/facebook-claim.ts";
import type { RunContext } from "../run/run-context.ts";
import { runFlowSteps } from "./flow-steps.ts";
import { addFacebookFieldsFromNotes } from "./test-payload-notes.ts";
import { matchingTriggerStep } from "./trigger-step.ts";

type FlowOutcome =
  { skipped: { skipped: true; reason: string } } | { response: unknown };

/** Reads the flow's steps, in order; a read error throws. */
async function readFlowSteps(supabase: any, automationId: string) {
  const { data: flowSteps, error: stepsError } = await supabase
    .from("automation_flow_steps")
    .select("*")
    .eq("automation_id", automationId)
    .order("sort_order", { ascending: true });
  if (stepsError) {
    console.error("Error fetching flow steps:", stepsError);
    throw stepsError;
  }
  return flowSteps;
}

/**
 * Runs a flow automation: its trigger must match the event (a test run by
 * id and a resumed run skip that check), then its steps run in graph order.
 */
export async function runFlow(
  context: RunContext,
  automation: any,
  claim: FacebookLeadClaim,
  startTime: number,
): Promise<FlowOutcome> {
  const { supabase, requestBody, payloadData } = context;
  const flowSteps = await readFlowSteps(supabase, automation.id);

  // In TEST mode (direct execution by automationId with test=true) the
  // trigger filter is bypassed, so the test always runs end-to-end and shows
  // up in the run history.
  const isTestRun =
    Boolean(requestBody.automationId) && Boolean(payloadData?.test);
  const triggerSteps = (flowSteps || []).filter(
    (s: any) => s.step_type === "trigger",
  );
  const incomingType = requestBody.trigger_type || requestBody.triggerType;
  const triggerStep = matchingTriggerStep(
    triggerSteps,
    incomingType,
    payloadData,
  );
  // A resumed run already matched its trigger when it started.
  if (
    triggerSteps.length > 0 &&
    !isTestRun &&
    !context.resumeAfterStepId &&
    !triggerStep
  ) {
    await claim.release();
    await supabase.from("automation_logs").insert({
      automation_id: automation.id,
      success: false,
      error_message: skipLogMessage(
        `trigger_config_mismatch (${incomingType || "unknown"})`,
      ),
      payload: payloadData,
      execution_time_ms: Date.now() - startTime,
    });
    return { skipped: { skipped: true, reason: "trigger_config_mismatch" } };
  }

  addFacebookFieldsFromNotes(payloadData);
  const stepResults = await runFlowSteps(
    context,
    automation,
    flowSteps,
    isTestRun,
  );
  return {
    response: {
      flow: true,
      // Marks the log of a run continued after its delay step, so the entry
      // count (src/components/automations/entry-count) counts the run once.
      ...(context.resumeAfterStepId && { resumed: true }),
      steps: stepResults,
      agent_output:
        stepResults.find((s) => s.action_type === "agent")?.response?.output ||
        null,
    },
  };
}
