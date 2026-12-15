import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import type { ToolExecutionContext } from "../tool-context.ts";

type CancelCampaignScheduleArgs = { schedule_id: string };

export async function executeCancelCampaignSchedule(
  args: CancelCampaignScheduleArgs,
  context: ToolExecutionContext,
) {
  const input = cancelCampaignScheduleInputSchema.parse(args);

  const { supabase, tenantId } = context;

  const { error } = await supabase
    .from("campaign_schedules")
    .update({ enabled: false })
    .eq("id", input.schedule_id)
    .eq("tenant_id", tenantId);
  if (error) {
    throw error;
  }
  return {
    success: true,
    schedule_id: input.schedule_id,
    enabled: false,
  };
}

const cancelCampaignScheduleInputSchema = toolInputObjectSchema.pipe(
  z.object({
    schedule_id: z.string({ required_error: "schedule_id is required" }),
  }),
);
