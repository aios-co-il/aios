import { z } from "npm:zod@3.25.76";
import {
  toolInputObjectSchema,
  optionalToolTextSchema,
  nullableToolTextSchema,
} from "../../tool-input-schemas.ts";
import type { ClientFields, ClientToolContext } from "../client-contracts.ts";

/** Creates a client with the requested agency or the existing tenant fallback. */
export async function executeCreateClient(
  args: ClientFields & { name: string; agency_id?: string },
  context: ClientToolContext,
) {
  const { supabase, tenantId, accessibleTenantIds } = context;
  const input = createClientInputSchema.parse(args);

  // tenant-scope: agency lookup retains the caller-resolved tenant set used by this creation flow (AIO-95).
  const { data: defaultAgency } = await supabase
    .from("agencies")
    .select("id")
    .in("tenant_id", accessibleTenantIds)
    .limit(1)
    .single();
  const agencyId = input.agency_id || defaultAgency?.id;
  if (agencyId == null) {
    throw new Error("clients.agency_id is required");
  }
  const { data, error } = await supabase
    .from("clients")
    .insert({
      name: input.name,
      contact_name: input.contact_name || null,
      phone: input.phone || null,
      email: input.email || null,
      notes: input.notes || null,
      tenant_id: tenantId,
      agency_id: agencyId,
      status: "active",
    })
    .select("id, name, status")
    .single();
  if (error) {
    throw error;
  }
  return { client_id: data.id, name: data.name, status: data.status };
}

const createClientInputSchema = toolInputObjectSchema.pipe(
  z.object({
    name: optionalToolTextSchema.pipe(
      z.string({ required_error: "name is required" }),
    ),
    contact_name: nullableToolTextSchema,
    phone: nullableToolTextSchema,
    email: nullableToolTextSchema,
    notes: nullableToolTextSchema,
    agency_id: optionalToolTextSchema,
  }),
);
