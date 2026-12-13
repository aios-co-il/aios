/** Which active inbound-webhook flow of the tenant a lead alert runs. */
import { asRecord } from "./record.ts";

/**
 * The explicit automation when it is an active flow of the tenant with an
 * inbound_webhook_lead trigger; otherwise the tenant's flow for the payload's
 * client, then its flow without a client, then its only flow.
 */
export async function resolveLeadAlertAutomation(
  supabase: any,
  tenantId: string,
  explicitAutomationId?: string | null,
  payloadClientId?: unknown,
): Promise<{
  automationId: string;
  configuration: Record<string, unknown>;
} | null> {
  if (explicitAutomationId) {
    const { data: automation } = await supabase
      .from("automations")
      .select("id, active, is_flow, tenant_id")
      .eq("id", explicitAutomationId)
      .eq("tenant_id", tenantId)
      .eq("active", true)
      .eq("is_flow", true)
      .maybeSingle();
    if (!automation) {
      return null;
    }

    const { data: triggerStep } = await supabase
      .from("automation_flow_steps")
      .select("action_type, configuration")
      .eq("automation_id", automation.id)
      .eq("step_type", "trigger")
      .maybeSingle();
    if (triggerStep?.action_type !== "inbound_webhook_lead") {
      return null;
    }

    return {
      automationId: automation.id,
      configuration: asRecord(triggerStep.configuration),
    };
  }

  const { data: triggerSteps } = await supabase
    .from("automation_flow_steps")
    .select(
      "automation_id, configuration, automations!inner(id, active, is_flow, tenant_id)",
    )
    .eq("step_type", "trigger")
    .eq("action_type", "inbound_webhook_lead")
    .eq("automations.tenant_id", tenantId)
    .eq("automations.active", true)
    .eq("automations.is_flow", true);

  const steps = triggerSteps ?? [];
  if (!steps.length) {
    return null;
  }

  const payloadClient =
    typeof payloadClientId === "string" ? payloadClientId : "";
  if (payloadClient) {
    const matched = steps.find(
      (step: any) => asRecord(step.configuration).client_id === payloadClient,
    );
    if (matched) {
      return {
        automationId: matched.automation_id,
        configuration: asRecord(matched.configuration),
      };
    }
  }

  const generic = steps.find(
    (step: any) => !asRecord(step.configuration).client_id,
  );
  if (generic) {
    return {
      automationId: generic.automation_id,
      configuration: asRecord(generic.configuration),
    };
  }

  if (steps.length === 1) {
    return {
      automationId: steps[0].automation_id,
      configuration: asRecord(steps[0].configuration),
    };
  }

  return null;
}
