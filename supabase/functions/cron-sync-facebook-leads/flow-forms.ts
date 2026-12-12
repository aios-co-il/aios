// Pass 2: flow trigger steps that name a Facebook form no integration maps.
import type { IntegrationSettings } from "./sync-context.ts";

export type FlowForm = {
  formId: string;
  tenantId: string;
  integrationId: string;
  automationId: string;
};

/** One entry per tenant and form, from active automations only. */
export async function uncoveredFlowForms(
  supabase: any,
  integrations: Array<any>,
): Promise<Map<string, FlowForm>> {
  const flowFormMap = new Map<string, FlowForm>();
  const { data: allFlowSteps } = await supabase
    .from("automation_flow_steps")
    .select("automation_id, configuration, tenant_id")
    .eq("step_type", "trigger")
    .not("configuration->>facebook_form_id", "is", null);

  if (!allFlowSteps || allFlowSteps.length === 0) {
    return flowFormMap;
  }

  // Build a set of all form_ids already covered by integrations
  const coveredFormIds = new Set<string>();
  for (const integration of integrations) {
    const settings = integration.settings as IntegrationSettings | null;
    const mappings = settings?.form_mappings || {};
    for (const fId of Object.keys(mappings)) {
      coveredFormIds.add(`${integration.tenant_id}:${fId}`);
    }
  }

  for (const step of allFlowSteps) {
    const config = step.configuration as any;
    const formId = config?.facebook_form_id;
    const integrationId = config?.facebook_integration_id;
    if (!formId || !integrationId) {
      continue;
    }

    const key = `${step.tenant_id}:${formId}`;
    if (coveredFormIds.has(key)) {
      continue;
    }

    // Verify automation is active
    const { data: autoCheck } = await supabase
      .from("automations")
      .select("id")
      .eq("id", step.automation_id)
      .eq("active", true)
      .maybeSingle();

    if (!autoCheck) {
      continue;
    }

    if (!flowFormMap.has(key)) {
      flowFormMap.set(key, {
        formId,
        tenantId: step.tenant_id,
        integrationId,
        automationId: step.automation_id,
      });
    }
  }
  return flowFormMap;
}
