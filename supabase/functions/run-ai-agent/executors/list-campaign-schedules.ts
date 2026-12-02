import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolNumberSchema } from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

type ListCampaignSchedulesArgs = {
  client_id?: string;
  only_enabled?: boolean;
  limit?: number;
};

/** Preserves the existing list_campaign_schedules executor and side-effect order. */
export async function executeListCampaignSchedules(
  args: ListCampaignSchedulesArgs,
  context: ToolExecutionContext,
) {
  const input = listCampaignSchedulesInputSchema.parse(args);

  const { supabase, tenantId } = context;

  let q = supabase
    .from("campaign_schedules")
    .select(
      "id, entity_id, entity_type, action, cron_expression, run_at, timezone, enabled, next_run_at, last_run_at, last_run_status, notes",
    )
    .eq("tenant_id", tenantId)
    .order("next_run_at", { ascending: true })
    .limit(input.limit ?? 50);
  if (args.client_id) {
    q = q.eq("client_id", args.client_id);
  }
  if (args.only_enabled) {
    q = q.eq("enabled", true);
  }
  const { data, error } = await q;
  if (error) {
    throw error;
  }
  return { count: data.length, schedules: data };
}

/** Fields consumed by listCampaignSchedules; parse once before executing the tool. */
const listCampaignSchedulesInputSchema = toolInputObjectSchema.pipe(
  z.object({
    limit: optionalToolNumberSchema,
  }),
);
