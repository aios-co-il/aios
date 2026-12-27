import { describeSentMessages } from "../../../_shared/broadcast/mailing-actions/sent-message.ts";
import { executeAddLeadUpdate } from "../../executors/crm-updates.ts";
import { executeEmail } from "../../executors/email.ts";
import { executeWebhook } from "../../executors/webhook.ts";
import { saveTelegramStepSession } from "../../telegram/session.ts";
import { sendTelegramStep } from "../../telegram/send.ts";
import { agentText, fillAgentText } from "./agent-text.ts";
import type { StepCall, StepOutcome } from "./types.ts";

/** A lead update; {{agent_output}} in its text takes the agent's text. */
export async function leadUpdateStep(call: StepCall): Promise<StepOutcome> {
  const { stepConfig, state } = call;
  const previous = state.previousStepOutput;
  if (stepConfig.update_text && previous) {
    const text =
      previous?.output || (typeof previous === "string" ? previous : "");
    stepConfig.update_text = stepConfig.update_text.replace(
      /\{\{agent_output\}\}/g,
      text,
    );
  }
  const response = await executeAddLeadUpdate(
    call.context.supabase,
    stepConfig,
    call.stepData,
    call.context.tenantId,
  );
  state.previousStepOutput = response;
  return { response };
}

/**
 * An email; its subject and body take the previous output's text, and
 * {{sent_messages}} the messages the run sent to the contact.
 */
export async function emailStep(call: StepCall): Promise<StepOutcome> {
  const { stepConfig, state } = call;
  const previous = state.previousStepOutput;
  if (previous) {
    const text = agentText(previous);
    if (stepConfig.subject_template) {
      stepConfig.subject_template = fillAgentText(
        stepConfig.subject_template,
        text,
      );
    }
    if (stepConfig.body_template) {
      stepConfig.body_template = fillAgentText(stepConfig.body_template, text);
    }
  }
  const response = await executeEmail(
    call.context.supabase,
    stepConfig,
    {
      ...call.stepData,
      sent_messages: describeSentMessages(state.sentMessages),
    },
    call.context.tenantId,
  );
  state.previousStepOutput = response;
  return { response };
}

/** A Telegram message; the step answers with its saved session when there is one. */
export async function telegramStep(call: StepCall): Promise<StepOutcome> {
  const { context, state } = call;
  const sent = await sendTelegramStep(
    context.supabase,
    context.tenantId,
    call.stepConfig,
    call.stepData,
    state.previousStepOutput,
  );
  state.previousStepOutput = sent;
  // Keeps previousStepOutput: a later send step still uses it.
  const response =
    (await saveTelegramStepSession(
      context.supabase,
      context.tenantId,
      context.payloadData,
      sent,
    )) ?? sent;
  return { response };
}

/** An outgoing webhook with the step's data. */
export async function webhookStep(call: StepCall): Promise<StepOutcome> {
  const response = await executeWebhook(call.stepConfig, call.stepData);
  call.state.previousStepOutput = response;
  return { response };
}
