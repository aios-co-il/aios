import { executeGreenApiMessage } from "../../executors/green-api-message.ts";
import { executeSendWhatsapp } from "../../executors/manychat-whatsapp.ts";
import { executeMetaWhatsappMessage } from "../../executors/meta-whatsapp.ts";
import {
  agentText,
  emptyAgentOutput,
  fillAgentText,
  fillMessageTemplate,
} from "./agent-text.ts";
import type { StepCall, StepOutcome } from "./types.ts";

/** A Green API or Manus line send; skipped when the agent gave no text. */
export async function greenApiStep(call: StepCall): Promise<StepOutcome> {
  const { stepConfig, state } = call;
  const previous = state.previousStepOutput;
  const skipped = emptyAgentOutput(stepConfig, previous);
  if (skipped) {
    console.log(
      "[trigger-automation] Skipping send step — agent returned no text output",
    );
    state.previousStepOutput = skipped;
    return { response: skipped };
  }
  fillMessageTemplate(stepConfig, previous);
  const response = await executeGreenApiMessage(
    call.context.supabase,
    stepConfig,
    call.stepData,
    call.context.tenantId,
    call.automation.tenant_id ?? null,
  );
  call.state.previousStepOutput = response;
  return { response };
}

/** A Meta WhatsApp send; template variables take the agent text too. */
export async function metaWhatsappStep(call: StepCall): Promise<StepOutcome> {
  const { stepConfig, state } = call;
  const previous = state.previousStepOutput;
  const skipped = emptyAgentOutput(stepConfig, previous);
  if (skipped) {
    state.previousStepOutput = skipped;
    return { response: skipped };
  }
  fillMessageTemplate(stepConfig, previous);
  if (Array.isArray(stepConfig.template_variables) && previous) {
    const text = agentText(previous);
    stepConfig.template_variables = stepConfig.template_variables.map(
      (value: string) => fillAgentText(String(value ?? ""), text),
    );
  }
  const response = await executeMetaWhatsappMessage(
    call.context.supabase,
    stepConfig,
    call.stepData,
    call.context.tenantId,
  );
  call.state.previousStepOutput = response;
  return { response };
}

/** A ManyChat WhatsApp send. */
export async function manychatWhatsappStep(
  call: StepCall,
): Promise<StepOutcome> {
  fillMessageTemplate(call.stepConfig, call.state.previousStepOutput);
  const response = await executeSendWhatsapp(
    call.context.supabase,
    call.stepConfig,
    call.stepData,
    call.context.tenantId,
  );
  call.state.previousStepOutput = response;
  return { response };
}
