/** The text an agent (or the previous step) produced, for a placeholder. */
export function agentText(previous: any): string {
  return (
    previous?.output ||
    (typeof previous === "string" ? previous : JSON.stringify(previous))
  );
}

/** Puts that text in for {{agent_output}}, then for {{previous_step_output}}. */
export function fillAgentText(template: string, text: string): string {
  return template
    .replace(/\{\{agent_output\}\}/g, text)
    .replace(/\{\{previous_step_output\}\}/g, text);
}

/**
 * A send step whose template waits for agent text the agent did not give.
 * A failed agent throws; an agent that chose to give no text (only tool calls,
 * or a suppressed AI step) skips the send instead of a misleading error.
 */
export function emptyAgentOutput(stepConfig: any, previous: any) {
  if (
    !stepConfig.message_template?.includes("{{agent_output}}") ||
    previous?.output
  ) {
    return null;
  }
  if (previous && previous.success === false) {
    throw new Error("כרמן לא החזירה תשובה לשליחה, לכן ההודעה לא נשלחה");
  }
  return { success: true, skipped: "empty_agent_output" };
}

/** Fills the step's message template with the previous output, in place. */
export function fillMessageTemplate(stepConfig: any, previous: any) {
  if (stepConfig.message_template && previous) {
    stepConfig.message_template = fillAgentText(
      stepConfig.message_template,
      agentText(previous),
    );
  }
}
