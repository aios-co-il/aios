// Pass 2, one flow form: read its leads with the referenced integration's
// token and trigger that flow's automation for each new lead.
import { processFlowLead } from "./flow-lead.ts";
import type { FlowForm } from "./flow-forms.ts";
import type { SyncContext } from "./sync-context.ts";

const DAY_MS = 24 * 60 * 60 * 1000;

/** The referenced active integration (with its token, or its source's). */
async function flowIntegration(supabase: any, integrationId: string) {
  const { data: fbInt } = await supabase
    .from("tenant_integrations")
    .select("api_key, shared_from_integration_id, last_sync_at")
    .eq("id", integrationId)
    .eq("is_active", true)
    .maybeSingle();

  let flowToken = fbInt?.api_key;
  if (!flowToken && fbInt?.shared_from_integration_id) {
    const { data: srcInt } = await supabase
      .from("tenant_integrations")
      .select("api_key")
      .eq("id", fbInt.shared_from_integration_id)
      .maybeSingle();
    flowToken = srcInt?.api_key;
  }
  return { fbInt, flowToken };
}

export async function syncFlowForm(
  ctx: SyncContext,
  info: FlowForm,
): Promise<void> {
  const { supabase } = ctx;
  const { fbInt, flowToken } = await flowIntegration(
    supabase,
    info.integrationId,
  );
  if (!flowToken) {
    return;
  }

  // Get trigger step config for sync_since_date
  const { data: triggerStep } = await supabase
    .from("automation_flow_steps")
    .select("configuration")
    .eq("automation_id", info.automationId)
    .eq("step_type", "trigger")
    .maybeSingle();
  const triggerConfig = triggerStep?.configuration as any;
  const syncSinceDate = triggerConfig?.sync_since_date;

  // Use last_sync_at from the integration, or sync_since_date from config, or default to 24h ago
  const flowSinceDate = fbInt?.last_sync_at
    ? new Date(fbInt.last_sync_at as string)
    : syncSinceDate
      ? new Date(syncSinceDate)
      : new Date(Date.now() - DAY_MS);
  const flowSinceTimestamp = Math.floor(flowSinceDate.getTime() / 1000);

  try {
    const fbUrl = `https://graph.facebook.com/v19.0/${info.formId}/leads?access_token=${flowToken}&since=${flowSinceTimestamp}&limit=500`;
    const fbResponse = await fetch(fbUrl);

    if (!fbResponse.ok) {
      console.error(
        `Facebook API error for flow form ${info.formId}:`,
        await fbResponse.text(),
      );
      return;
    }

    const fbData = await fbResponse.json();
    for (const fbLead of fbData.data || []) {
      await processFlowLead(ctx, info, triggerConfig, fbLead);
    }
  } catch (formError) {
    console.error(`Error processing flow form ${info.formId}:`, formError);
    ctx.totals.errors.push(`Flow form ${info.formId}: ${formError}`);
  }
}
