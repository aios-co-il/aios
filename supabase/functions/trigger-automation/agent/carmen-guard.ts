/**
 * Carmen WhatsApp flows are owned end-to-end by `handleCarmenMessage` in the
 * webhooks (green-api-webhook / manus-wa-webhook). Running the flow's agent
 * node as well duplicates replies and leaks the node's `step_instruction`
 * (treated as a user message) back into the chat as "ההנחיות נשמרו" loops.
 */

/** Trigger step config wins (Flow Builder); legacy automation.configuration is the fallback. */
export function isCarmenSessionFlow(flowSteps: Array<any>, automation: any) {
  const triggerStep = (flowSteps || []).find(
    (s: any) => s.step_type === "trigger",
  );
  const triggerCfg = triggerStep?.configuration || {};
  return (
    triggerStep?.action_type === "carmen_whatsapp_session" ||
    triggerCfg.carmen_session_mode ||
    automation.configuration?.carmen_session_mode
  );
}

/**
 * Marks every node after the agent node as skipped, so the send step after it
 * (which would otherwise log "send_manus_message" without text) is not
 * reported as a successful run.
 */
export function skipCarmenAgentNode(
  stepId: string,
  outEdges: Record<string, Array<{ targetId: string }>>,
  skippedNodes: Set<string>,
  automationId: string,
) {
  console.log(
    "[trigger-automation] Skipping legacy Carmen agent path — owned by webhook handler",
    { automationId },
  );
  const queue: Array<string> = [stepId];
  while (queue.length) {
    const cur = queue.shift()!;
    for (const edge of outEdges[cur] || []) {
      if (!skippedNodes.has(edge.targetId)) {
        skippedNodes.add(edge.targetId);
        queue.push(edge.targetId);
      }
    }
  }
  return {
    stepResponse: { success: true, skipped: "carmen_owned_by_webhook" },
    previousStepOutput: {
      success: true,
      output: "",
      skipped: "carmen_owned_by_webhook",
    },
  };
}
