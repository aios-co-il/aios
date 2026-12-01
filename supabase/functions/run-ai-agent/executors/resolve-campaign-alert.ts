import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolTextSchema } from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

type ResolveCampaignAlertArgs = { alert_id: string };

/** Preserves the existing resolve_campaign_alert executor and side-effect order. */
export async function executeResolveCampaignAlert(
  args: ResolveCampaignAlertArgs,
  context: ToolExecutionContext,
) {
  const input = resolveCampaignAlertInputSchema.parse(args);

  const { supabase, accessibleTenantIds } = context;

  const { error } = await supabase
    .from("campaign_alerts")
    .update({
      resolved_at: new Date().toISOString(),
      acknowledged_at: new Date().toISOString(),
    })
    .eq("id", input.alert_id)
    .in("tenant_id", accessibleTenantIds);
  if (error) {
    return { error: error.message };
  }
  return {
    success: true,
    alert_id: input.alert_id,
    resolved: true,
  };
}

/** Fields consumed by resolveCampaignAlert; parse once before executing the tool. */
const resolveCampaignAlertInputSchema = toolInputObjectSchema.pipe(
  z.object({
    alert_id: optionalToolTextSchema.pipe(
      z.string({ required_error: "alert_id is required" }),
    ),
  }),
);
