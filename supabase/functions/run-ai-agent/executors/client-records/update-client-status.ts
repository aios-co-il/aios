import { z } from "npm:zod@3.25.76";
import {
  toolInputObjectSchema,
  optionalToolTextSchema,
} from "../../tool-input-schemas.ts";
import type { ClientFields, ClientToolContext } from "../client-contracts.ts";
import { Constants } from "../../../_shared/database.types.ts";
import { assertCallerCanAccessClient } from "../../../_shared/auth-helpers.ts";

/** Updates client status after checking caller access. */
export async function executeUpdateClientStatus(
  args: { client_id: string; status: NonNullable<ClientFields["status"]> },
  context: ClientToolContext,
) {
  const { supabase, accessibleTenantIds, callerScope } = context;
  const input = updateClientStatusInputSchema.parse(args);

  const clientId = input.client_id ?? "";
  await assertCallerCanAccessClient(supabase, clientId, callerScope);
  const { data, error } = await supabase
    .from("clients")
    .update({
      status: input.status,
    })
    .eq("id", clientId)
    .in("tenant_id", accessibleTenantIds)
    .select("id, name, status")
    .single();
  if (error) {
    throw error;
  }
  return data;
}

const updateClientStatusInputSchema = toolInputObjectSchema.pipe(
  z.object({
    client_id: optionalToolTextSchema,
    status: z.preprocess(
      (value) => value || undefined,
      z.enum(Constants.public.Enums.client_status).optional(),
    ),
  }),
);
