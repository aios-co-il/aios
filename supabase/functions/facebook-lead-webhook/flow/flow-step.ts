import {
  claimFacebookLeadIntake,
  findExistingFacebookLead,
  shouldCreateCrmLeadForFacebookFlow,
  wasFacebookLeadAutomationClaimed,
} from "../../_shared/facebook-lead-dedup.ts";
import type { WebhookContext } from "../context.ts";
import { fetchFacebookLead } from "../leadgen/lead-fields.ts";
import { flowAccessToken } from "./flow-token.ts";
import { buildFlowLead } from "./flow-lead.ts";
import { saveFlowLead, triggerFlow } from "./flow-run.ts";

/** A Facebook trigger step of a flow. */
export type FlowStep = {
  automation_id: string;
  tenant_id: string;
  configuration: FlowTriggerConfig | null;
};

/** The trigger step's settings the webhook reads. */
export type FlowTriggerConfig = {
  facebook_integration_id?: string;
  client_id?: string | null;
  agency_id?: string | null;
  [key: string]: unknown;
};

/**
 * Runs one flow for the lead, unless its tenant already ran it, the flow is
 * off, its integration has no token, or the lead was already taken in.
 */
export async function runFlowStep(
  ctx: WebhookContext,
  flowStep: FlowStep,
  leadgenId: string,
  formId: string,
  processedTenants: Set<string>,
): Promise<void> {
  const { supabase } = ctx;
  const stepConfig = flowStep.configuration as FlowTriggerConfig;
  const flowTenantId = flowStep.tenant_id;
  const fbIntegrationId = stepConfig?.facebook_integration_id;

  if (processedTenants.has(flowTenantId) || !fbIntegrationId) {
    return;
  }

  // Verify the automation is active
  const { data: flowAutomation } = await supabase
    .from("automations")
    .select("id, active")
    .eq("id", flowStep.automation_id)
    .eq("active", true)
    .maybeSingle();
  if (!flowAutomation) {
    return;
  }

  const { data: flowTriggerStep } = await supabase
    .from("automation_flow_steps")
    .select("action_type, configuration")
    .eq("automation_id", flowStep.automation_id)
    .eq("step_type", "trigger")
    .maybeSingle();
  const skipCrmLead = !(await shouldCreateCrmLeadForFacebookFlow(
    supabase,
    flowStep.automation_id,
    stepConfig,
    flowTriggerStep?.action_type,
  ));

  const accessToken = await flowAccessToken(supabase, fbIntegrationId);
  if (!accessToken) {
    return;
  }

  const intake = await claimFacebookLeadIntake(supabase, {
    tenantId: flowTenantId,
    leadgenId,
    formId,
  });
  if (intake.duplicate) {
    processedTenants.add(flowTenantId);
    return;
  }

  const alreadyClaimed = await wasFacebookLeadAutomationClaimed(supabase, {
    tenantId: flowTenantId,
    automationId: flowStep.automation_id,
    leadgenId,
  });
  if (alreadyClaimed) {
    processedTenants.add(flowTenantId);
    return;
  }

  const existingLead = await findExistingFacebookLead(supabase, {
    tenantId: flowTenantId,
    leadgenId,
  });

  const leadData = await fetchFacebookLead(
    leadgenId,
    accessToken,
    "Failed to fetch lead from Facebook for flow:",
  );
  if (!leadData) {
    return;
  }

  const lead = await buildFlowLead(supabase, {
    leadData,
    leadgenId,
    formId,
    tenantId: flowTenantId,
    stepConfig,
  });

  const saved = await saveFlowLead(supabase, lead, {
    skipCrmLead,
    existingLeadId: existingLead?.id || null,
    tenantId: flowTenantId,
    leadgenId,
    formId,
  });
  if (saved.stop) {
    if (saved.markProcessed) {
      processedTenants.add(flowTenantId);
    }
    return;
  }

  processedTenants.add(flowTenantId);
  await triggerFlow(ctx, flowStep, lead, {
    flowLeadId: saved.leadId,
    skipCrmLead,
    tenantId: flowTenantId,
    leadgenId,
    formId,
  });
}
