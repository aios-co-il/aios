import { prepareAgentRun } from "../agent-run.ts";
import { callRunAiAgent } from "../agent/call.ts";
import { legacyAgentBody } from "../agent/legacy-body.ts";
import type { AgentPayload } from "../agent/types.ts";
import type { AutomationRunCaller } from "../run-caller.ts";
import { isLeadAction } from "../../_shared/lead-actions/action-types.ts";
import { executeLeadAction } from "../../_shared/lead-actions/execute.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import {
  executeAddClientUpdate,
  executeAddLeadUpdate,
} from "../executors/crm-updates.ts";
import { executeCreateLead } from "../executors/create-lead.ts";
import { executeCreateTask } from "../executors/create-task.ts";
import { executeEmail } from "../executors/email.ts";
import {
  executeNotification,
  executeStatusUpdate,
} from "../executors/status-update.ts";
import { executeSendSignature } from "../executors/send-signature.ts";
import { executeWebhook } from "../executors/webhook.ts";
import { executeMetaWhatsappMessage } from "../executors/meta-whatsapp.ts";
import { executeGreenApiToCampaigner } from "../executors/campaigner-message.ts";
import { executeGreenApiMessage } from "../executors/green-api-message.ts";
import { executeSendWhatsapp } from "../executors/manychat-whatsapp.ts";
import { executeCreateManychatSubscriber } from "../executors/manychat-create-subscriber.ts";

/** An automation without flow steps: one action, configured on the automation row. */
export interface LegacyAutomation {
  id: string;
  tenant_id?: string | null;
  action_type: string;
  configuration?: Record<string, unknown> | null;
}

type OrgActionExecutor = (
  supabase: DbClient,
  config: unknown,
  payloadData: unknown,
  tenantId: string,
  automationTenantId: string | null,
) => Promise<unknown>;

/**
 * The actions that take the client, the configuration, the payload, the org
 * the run is in and the automation row's org (which a named line must belong to).
 */
const ORG_ACTIONS: Record<string, OrgActionExecutor> = {
  email: executeEmail,
  send_whatsapp: executeSendWhatsapp,
  create_manychat_subscriber: executeCreateManychatSubscriber,
  send_greenapi_message: executeGreenApiMessage,
  send_manus_message: executeGreenApiMessage,
  send_meta_whatsapp_message: executeMetaWhatsappMessage,
  send_greenapi_to_campaigner: executeGreenApiToCampaigner,
  add_lead_update: executeAddLeadUpdate,
  add_client_update: executeAddClientUpdate,
  create_task: executeCreateTask,
  create_lead: executeCreateLead,
  send_signature: executeSendSignature,
};

/**
 * Runs the single action of an automation that has no flow steps, by its
 * action_type. An unknown action_type runs nothing and answers undefined.
 */
export async function runLegacyAction(
  supabase: DbClient,
  runCaller: AutomationRunCaller | null,
  tenantId: string,
  automation: LegacyAutomation,
  payloadData: AgentPayload,
  triggerType: string,
): Promise<unknown> {
  const { action_type: actionType, configuration } = automation;
  if (actionType === "webhook") {
    return await executeWebhook(configuration, payloadData);
  }
  if (actionType === "notification") {
    return await executeNotification(configuration, payloadData);
  }
  if (actionType === "update_status") {
    return await executeStatusUpdate(supabase, configuration, payloadData);
  }
  if (
    typeof actionType === "string" &&
    Object.hasOwn(ORG_ACTIONS, actionType)
  ) {
    return await ORG_ACTIONS[actionType](
      supabase,
      configuration,
      payloadData,
      tenantId,
      automation.tenant_id ?? null,
    );
  }
  if (isLeadAction(actionType)) {
    return await executeLeadAction(
      supabase,
      tenantId,
      actionType,
      configuration || {},
      payloadData,
      triggerType,
    );
  }
  if (actionType === "agent") {
    return await runLegacyAgent(
      supabase,
      runCaller,
      tenantId,
      automation,
      payloadData,
    );
  }
  return undefined;
}

/** The legacy "agent" action: one run-ai-agent call with the payload as lead data. */
async function runLegacyAgent(
  supabase: DbClient,
  runCaller: AutomationRunCaller | null,
  tenantId: string,
  automation: LegacyAutomation,
  payloadData: AgentPayload,
) {
  const agentId = automation.configuration?.agent_id;
  if (!agentId) {
    return { error: "No agent_id configured in automation" };
  }
  const agentRun = await prepareAgentRun(
    supabase,
    runCaller,
    { tenantId, agentId },
    legacyAgentBody(agentId, automation.id, payloadData),
  );
  return "refusal" in agentRun
    ? { error: agentRun.refusal }
    : await callRunAiAgent(agentRun);
}
