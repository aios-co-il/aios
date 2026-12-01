import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolTextSchema } from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { integrationTypesFor } from "../whatsapp-lines.ts";

type ListIntegrationsArgs = { type?: string; only_active?: boolean };

export async function executeListIntegrations(
  args: ListIntegrationsArgs,
  context: ToolExecutionContext,
) {
  const input = listIntegrationsInputSchema.parse(args);

  const { supabase, accessibleTenantIds } = context;

  let q = supabase
    .from("tenant_integrations")
    .select(
      "id, integration_type, is_active, settings, last_sync_at, created_at",
    )
    .in("tenant_id", accessibleTenantIds);
  if (input.type) {
    q = q.in("integration_type", integrationTypesFor(input.type));
  }
  if (args.only_active) {
    q = q.eq("is_active", true);
  }
  const { data, error } = await q.order("integration_type");
  if (error) {
    throw error;
  }
  return {
    count: data?.length || 0,
    integrations: (data || []).map((i) => ({
      id: i.id,
      type: i.integration_type,
      is_active: i.is_active,
      last_sync_at: i.last_sync_at,
    })),
  };
}

/** Fields consumed by listIntegrations; parse once before executing the tool. */
const listIntegrationsInputSchema = toolInputObjectSchema.pipe(
  z.object({
    type: optionalToolTextSchema.pipe(
      z.string({ required_error: "type is required" }),
    ),
  }),
);
