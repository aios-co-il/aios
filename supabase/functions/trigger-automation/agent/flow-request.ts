import { buildWaNotifyFromOrigin } from "../../_shared/carmen-session-identity.ts";
import { buildAgentCommand } from "./command-text.ts";
import { restoreCarmenHistory } from "./session-history.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { AgentNodeConfig, AgentPayload } from "./types.ts";

export interface FlowAgentNode {
  tenantId: string;
  automationId: string;
  agentId: string;
  stepConfig: AgentNodeConfig;
  stepData: Record<string, unknown>;
  payloadData: AgentPayload;
}

function leadDataOf(stepData: Record<string, unknown>) {
  return {
    lead_id: stepData.lead_id,
    contact_name: stepData.contact_name,
    phone: stepData.phone,
    email: stepData.email,
    company_name: stepData.company_name,
    source: stepData.source,
    notes: stepData.notes,
    status: stepData.status,
    pipeline_stage: stepData.pipeline_stage,
    agency_name: stepData.agency_name,
    ...Object.fromEntries(
      Object.entries(stepData).filter(([k]) => k.startsWith("fb_")),
    ),
  };
}

/**
 * A node may pin skins from the ai_skills catalog with
 * configuration.skin_slugs (array) or .skin (string); run-ai-agent resolves
 * them by slug as task_skills.
 */
function nodeSkinsOf(stepConfig: AgentNodeConfig): Array<string> {
  if (Array.isArray(stepConfig.skin_slugs)) {
    return stepConfig.skin_slugs;
  }
  return stepConfig.skin ? [stepConfig.skin] : [];
}

/** The run-ai-agent body for a flow agent node, before prepareAgentRun binds the caller. */
export async function buildFlowAgentRequest(
  supabase: Pick<DbClient, "from">,
  node: FlowAgentNode,
) {
  const { tenantId, automationId, agentId, stepConfig, stepData, payloadData } =
    node;
  const { commandText, temperature } = buildAgentCommand(
    stepConfig,
    stepData,
    payloadData,
  );
  const carmenHistory = await restoreCarmenHistory(
    supabase,
    tenantId,
    payloadData,
  );
  const body: Record<string, unknown> = {
    agent_id: agentId,
    command_text: commandText,
    temperature,
    automation_id: automationId,
    user_name: payloadData?.user_name || "מערכת",
    lead_data: leadDataOf(stepData),
  };
  const nodeSkins = nodeSkinsOf(stepConfig);
  if (nodeSkins.length > 0) {
    body.task_skills = nodeSkins;
  }
  if (carmenHistory.length > 0) {
    body.conversation_history = carmenHistory;
  }
  const waNotify = buildWaNotifyFromOrigin({
    tenantId,
    automationId,
    connectionUserId: String(payloadData?.connection_user_id || ""),
    chatId: payloadData?.chat_id || payloadData?.group_chat_id || "",
    speakerPhone: payloadData?.sender_phone || payloadData?.phone || null,
  });
  if (waNotify) {
    body.wa_notify = waNotify;
  }
  return { body, commandText, carmenHistory };
}
