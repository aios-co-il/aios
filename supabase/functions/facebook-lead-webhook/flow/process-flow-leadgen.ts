import type { WebhookContext } from "../context.ts";
import { type FlowStep, runFlowStep } from "./flow-step.ts";

/**
 * A lead whose form no integration maps: each active flow whose Facebook
 * trigger names the form runs once per tenant. Returns false only when
 * the lookup succeeds and no flow trigger names the form.
 */
export async function processFlowLeadgen(
  ctx: WebhookContext,
  leadgenId: string,
  formId: string,
): Promise<boolean> {
  const { data: flowSteps, error } = await ctx.supabase
    .from("automation_flow_steps")
    .select("automation_id, configuration, tenant_id")
    .eq("step_type", "trigger")
    .filter("configuration->>facebook_form_id", "eq", formId);

  if (error) {
    // A failed lookup is not an absent trigger: count it as handled so the
    // lead is not recorded as unmapped.
    console.error("Flow trigger lookup failed:", error);
    return true;
  }
  if (!flowSteps || flowSteps.length === 0) {
    return false;
  }

  // Track which tenants we've already processed for this leadgen_id
  const processedTenants = new Set<string>();
  for (const flowStep of flowSteps as Array<FlowStep>) {
    await runFlowStep(ctx, flowStep, leadgenId, formId, processedTenants);
  }
  return true;
}
