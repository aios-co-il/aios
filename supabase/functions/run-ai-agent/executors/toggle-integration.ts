import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import {
  optionalToolTextSchema,
  toolBooleanSchema,
} from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

type ToggleIntegrationArgs = {
  integration_id: string;
  is_active: boolean;
};

export async function executeToggleIntegration(
  args: ToggleIntegrationArgs,
  context: ToolExecutionContext,
) {
  const input = toggleIntegrationInputSchema.parse(args);

  const { supabase, accessibleTenantIds } = context;

  const { data, error } = await supabase
    .from("tenant_integrations")
    .update({ is_active: input.is_active })
    .eq("id", input.integration_id)
    .in("tenant_id", accessibleTenantIds)
    .select("id, integration_type, is_active")
    .single();
  if (error) {
    throw error;
  }
  return data;
}

/** Fields consumed by toggleIntegration; parse once before executing the tool. */
const toggleIntegrationInputSchema = toolInputObjectSchema.pipe(
  z.object({
    is_active: toolBooleanSchema,
    integration_id: optionalToolTextSchema.pipe(
      z.string({ required_error: "integration_id is required" }),
    ),
  }),
);
