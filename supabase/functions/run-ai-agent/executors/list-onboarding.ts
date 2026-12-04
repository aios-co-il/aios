import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolNumberSchema } from "../tool-input-schemas.ts";
import { Constants } from "../../_shared/database.types.ts";
import type { AgentRow } from "../database-contracts.ts";

import type { ToolExecutionContext } from "../tool-context.ts";
import type { OnboardingListRow } from "../tool-contracts-marketing.ts";

type ListOnboardingArgs = {
  status?: AgentRow<"client_onboarding">["status"];
  limit?: number;
};

/** Preserves the existing list_onboarding executor and side-effect order. */
export async function executeListOnboarding(
  args: ListOnboardingArgs,
  context: ToolExecutionContext,
) {
  const input = listOnboardingInputSchema.parse(args);

  const { supabase, accessibleTenantIds } = context;

  let query = supabase
    .from("client_onboarding")
    .select("id, title, status, clients(name)")
    .in("tenant_id", accessibleTenantIds)
    .order("created_at", { ascending: false })
    .limit(input.limit ?? 20);
  const filterValue = input.status;
  if (filterValue) {
    query = query.eq("status", filterValue);
  }
  const { data, error } = await query;
  if (error) {
    throw error;
  }
  return {
    count: data.length,
    onboarding: data.map((o: OnboardingListRow) => ({
      ...o,
      client_name: o.clients?.name,
    })),
  };
}

/** Fields consumed by listOnboarding; parse once before executing the tool. */
const listOnboardingInputSchema = toolInputObjectSchema.pipe(
  z.object({
    limit: optionalToolNumberSchema,
    status: z.preprocess(
      (value) => value || undefined,
      z.enum(Constants.public.Enums.onboarding_status).optional(),
    ),
  }),
);
