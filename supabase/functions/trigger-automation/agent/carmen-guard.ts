interface FlowStep {
  step_type?: string;
  action_type?: string;
  configuration?: { carmen_session_mode?: unknown } | null;
}

/**
 * Carmen WhatsApp flows are owned end-to-end by `handleCarmenMessage` in the
 * webhooks (green-api-webhook / manus-wa-webhook). Running the flow's agent
 * node as well duplicates replies and leaks the node's `step_instruction`
 * (treated as a user message) back into the chat as "ההנחיות נשמרו" loops.
 */

/** Trigger step config wins (Flow Builder); legacy automation.configuration is the fallback. */
export function isCarmenSessionFlow(
  flowSteps: Array<FlowStep> | null,
  automation: { configuration?: { carmen_session_mode?: unknown } | null },
) {
  const triggerStep = (flowSteps || []).find((s) => s.step_type === "trigger");
  const triggerCfg = triggerStep?.configuration || {};
  return Boolean(
    triggerStep?.action_type === "carmen_whatsapp_session" ||
    triggerCfg.carmen_session_mode ||
    automation.configuration?.carmen_session_mode,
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
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i];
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
