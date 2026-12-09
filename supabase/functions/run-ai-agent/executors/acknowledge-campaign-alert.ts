import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolTextSchema } from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

type AcknowledgeCampaignAlertArgs = { alert_id: string };

/** Preserves the existing acknowledge_campaign_alert executor and side-effect order. */
export async function executeAcknowledgeCampaignAlert(
  args: AcknowledgeCampaignAlertArgs,
  context: ToolExecutionContext,
) {
  const input = acknowledgeCampaignAlertInputSchema.parse(args);

  const { supabase, accessibleTenantIds } = context;

  const { error } = await supabase
    .from("campaign_alerts")
    .update({ acknowledged_at: new Date().toISOString() })
    .eq("id", input.alert_id)
    .in("tenant_id", accessibleTenantIds);
  if (error) {
    return { error: error.message };
  }
  return { success: true, alert_id: input.alert_id };
}

/** Fields consumed by acknowledgeCampaignAlert; parse once before executing the tool. */
const acknowledgeCampaignAlertInputSchema = toolInputObjectSchema.pipe(
  z.object({
    alert_id: optionalToolTextSchema.pipe(
      z.string({ required_error: "alert_id is required" }),
    ),
  }),
);
