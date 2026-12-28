import { executeMailingAction } from "../../../_shared/broadcast/mailing-actions/execute.ts";
import {
  MAILING_ACTION_TYPES,
  type MailingActionType,
} from "../../../_shared/broadcast/mailing-actions/types.ts";
import { isLeadAction } from "../../../_shared/lead-actions/action-types.ts";
import { executeLeadAction } from "../../../_shared/lead-actions/execute.ts";
import { resolveTenantOwnerId } from "../../../_shared/signature/email-settings.ts";
import { enqueueBroadcastAsService } from "../../email/enqueue-broadcast.ts";
import { resolveAutomationEmailFrom } from "../../email/from-address.ts";
import { runTriggerType } from "../../run/run-context.ts";
import { agentStep } from "./agent-step.ts";
import {
  emailStep,
  leadUpdateStep,
  telegramStep,
  webhookStep,
} from "./content-steps.ts";
import { SIMPLE_STEPS } from "./simple-steps.ts";
import {
  greenApiStep,
  manychatWhatsappStep,
  metaWhatsappStep,
} from "./send-steps.ts";
import { statusStep } from "./status-step.ts";
import type { StepCall, StepOutcome } from "./types.ts";

const STEPS: Record<string, (call: StepCall) => Promise<StepOutcome>> = {
  agent: agentStep,
  send_greenapi_message: greenApiStep,
  send_manus_message: greenApiStep,
  send_meta_whatsapp_message: metaWhatsappStep,
  send_whatsapp: manychatWhatsappStep,
  webhook: webhookStep,
  add_lead_update: leadUpdateStep,
  update_status: statusStep,
  send_telegram: telegramStep,
  email: emailStep,
  ...SIMPLE_STEPS,
};

/** Runs a lead action or a mailing action. */
async function catalogStep(
  call: StepCall,
  actionType: string,
): Promise<StepOutcome> {
  const { context, automation, stepConfig, stepData } = call;
  const { supabase, tenantId } = context;
  const triggerType = runTriggerType(context, automation);
  if (isLeadAction(actionType)) {
    const response = await executeLeadAction(
      supabase,
      tenantId,
      actionType,
      stepConfig,
      stepData,
      triggerType,
    );
    call.state.previousStepOutput = response;
    return { response };
  }
  if (!(MAILING_ACTION_TYPES as ReadonlyArray<string>).includes(actionType)) {
    return { response: null };
  }
  const response = await executeMailingAction(
    actionType as MailingActionType,
    supabase,
    stepConfig,
    stepData,
    tenantId,
    {
      automationId: automation.id,
      triggerType,
      resolveOwnerId: resolveTenantOwnerId,
      resolveEmailFrom: resolveAutomationEmailFrom,
      enqueue: enqueueBroadcastAsService,
      onQueued: (message) => call.state.sentMessages.push(message),
    },
  );
  call.state.previousStepOutput = response;
  return { response };
}

/** Runs an action step by its type; an unknown type does nothing. */
export function runActionStep(
  call: StepCall,
  actionType: string,
): Promise<StepOutcome> {
  const step = Object.prototype.hasOwnProperty.call(STEPS, actionType)
    ? STEPS[actionType]
    : null;
  return step ? step(call) : catalogStep(call, actionType);
}
