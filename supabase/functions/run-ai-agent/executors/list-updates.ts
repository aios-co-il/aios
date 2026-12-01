import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import {
  optionalToolTextSchema,
  optionalToolNumberSchema,
} from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { assertCallerCanAccessClient } from "../../_shared/auth-helpers.ts";
import { listUpdates } from "../list-updates.ts";

type ListUpdatesArgs = {
  entity_type: "client" | "lead";
  entity_id: string;
  limit?: number;
};

/** Preserves the existing list_updates executor and side-effect order. */
export async function executeListUpdates(
  args: ListUpdatesArgs,
  context: ToolExecutionContext,
) {
  const input = listUpdatesInputSchema.parse(args);

  const { supabase, tenantId, accessibleTenantIds, callerScope } = context;

  if (args.entity_type === "client") {
    await assertCallerCanAccessClient(supabase, input.entity_id, callerScope);
  }
  return await listUpdates(supabase, {
    entityType: args.entity_type,
    entityId: input.entity_id,
    tenantId,
    accessibleTenantIds,
    limit: input.limit,
  });
}

/** Fields consumed by listUpdates; parse once before executing the tool. */
const listUpdatesInputSchema = toolInputObjectSchema.pipe(
  z.object({
    entity_id: optionalToolTextSchema.pipe(
      z.string({ required_error: "entity_id is required" }),
    ),
    limit: optionalToolNumberSchema,
  }),
);
