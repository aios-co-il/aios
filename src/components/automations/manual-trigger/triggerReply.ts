/** What trigger-automation answers for one step of a flow run. */
interface StepResult {
  action_type?: string;
  success?: boolean;
  error?: string;
}

/** The first result of a trigger-automation run, as the dialog reads it. */
interface FlowResponse {
  flow?: unknown;
  agent_output?: string;
  steps?: Array<StepResult>;
  output?: string;
}

function stepLines(steps: Array<StepResult> | undefined): string | undefined {
  return steps
    ?.map((s) =>
      s.success ? `✅ ${s.action_type}` : `❌ ${s.action_type}: ${s.error}`,
    )
    ?.join("\n");
}

/**
 * The agent bubble for a trigger-automation reply: the agent's output with
 * the other steps' results under it, a flow's step results, or the
 * automation's output.
 */
export function triggerReplyContent(data: unknown): string {
  const result = (data as { results?: Array<unknown> } | null)?.results?.[0] as
    { response?: FlowResponse } | undefined;
  const flowResponse = (result?.response || result) as FlowResponse | undefined;

  if (flowResponse?.flow && flowResponse?.agent_output) {
    const stepsInfo =
      stepLines(flowResponse.steps?.filter((s) => s.action_type !== "agent")) ||
      "";
    const agentContent = flowResponse.agent_output;
    return stepsInfo ? `${agentContent}\n\n---\n${stepsInfo}` : agentContent;
  }
  if (flowResponse?.flow) {
    return stepLines(flowResponse.steps) || "הפלוו הופעל בהצלחה";
  }
  return flowResponse?.output || "האוטומציה הופעלה בהצלחה.";
}
