import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolTextSchema } from "../tool-input-schemas.ts";
import { Constants } from "../../_shared/database.types.ts";
import type { AgentRow } from "../database-contracts.ts";

import type { ToolExecutionContext } from "../tool-context.ts";

type UpdateOnboardingStatusArgs = {
  onboarding_id: string;
  status: AgentRow<"client_onboarding">["status"];
};

/** Preserves the existing update_onboarding_status executor and side-effect order. */
export async function executeUpdateOnboardingStatus(
  args: UpdateOnboardingStatusArgs,
  context: ToolExecutionContext,
) {
  const input = updateOnboardingStatusInputSchema.parse(args);

  const { supabase, accessibleTenantIds } = context;

  const { data, error } = await supabase
    .from("client_onboarding")
    .update({
      status: input.status,
    })
    .eq("id", input.onboarding_id)
    .in("tenant_id", accessibleTenantIds)
    .select("id, title, status")
    .single();
  if (error) {
    throw error;
  }
  return data;
}

/** Fields consumed by updateOnboardingStatus; parse once before executing the tool. */
const updateOnboardingStatusInputSchema = toolInputObjectSchema.pipe(
  z.object({
    status: z.preprocess(
      (value) => value || undefined,
      z.enum(Constants.public.Enums.onboarding_status).optional(),
    ),
    onboarding_id: optionalToolTextSchema.pipe(
      z.string({ required_error: "onboarding_id is required" }),
    ),
  }),
);
