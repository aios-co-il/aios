function agentTextOf(previousStepOutput: any): string {
  return (
    previousStepOutput?.output ||
    (typeof previousStepOutput === "string"
      ? previousStepOutput
      : JSON.stringify(previousStepOutput))
  );
}

function fillStepFields(template: string, stepData: any): string {
  return template.replace(
    /\{\{([a-zA-Z_][a-zA-Z0-9_]*)\}\}/g,
    (match: string, key: string) => {
      const value = stepData?.[key];
      if (value === undefined || value === null) {
        return match;
      }
      if (typeof value === "object") {
        return JSON.stringify(value);
      }
      return String(value);
    },
  );
}

/**
 * Fills `stepConfig.message_template` in place: the previous step's output,
 * the contact name, then any `{{field}}` from the step data.
 */
export function fillTelegramTemplate(
  stepConfig: any,
  stepData: any,
  previousStepOutput: any,
): void {
  if (stepConfig.message_template && previousStepOutput) {
    const agentText = agentTextOf(previousStepOutput);
    stepConfig.message_template = stepConfig.message_template.replace(
      /\{\{agent_output\}\}/g,
      agentText,
    );
    stepConfig.message_template = stepConfig.message_template.replace(
      /\{\{previous_step_output\}\}/g,
      agentText,
    );
  }
  if (!stepConfig.message_template) {
    return;
  }
  const contactName =
    stepData?.contact_name || stepData?.sender_name || stepData?.name || "";
  stepConfig.message_template = stepConfig.message_template.replace(
    /\{\{contact_name\}\}/g,
    contactName,
  );
  stepConfig.message_template = fillStepFields(
    stepConfig.message_template,
    stepData,
  );
}

/** The step's chat id; `{{chat_id}}` takes the incoming chat. */
export function telegramChatIdOf(stepConfig: any, stepData: any): string {
  const telegramChatId = stepConfig.telegram_chat_id || "";
  if (telegramChatId === "{{chat_id}}") {
    return stepData?.chat_id || stepData?.telegram_chat_id || "";
  }
  return telegramChatId;
}
