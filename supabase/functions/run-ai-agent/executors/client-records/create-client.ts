import { z } from "npm:zod@3.25.76";
import {
  toolInputObjectSchema,
  optionalToolTextSchema,
  nullableToolTextSchema,
} from "../../tool-input-schemas.ts";
import type { ClientFields, ClientToolContext } from "../client-contracts.ts";
import { assertAgencyOfTenant } from "./assert-agency.ts";

/** Creates a client under the requested agency, or the organization's default. */
export async function executeCreateClient(
  args: ClientFields & { name: string; agency_id?: string },
  context: ClientToolContext,
) {
  const { supabase, tenantId } = context;
  const input = createClientInputSchema.parse(args);

  if (input.agency_id) {
    await assertAgencyOfTenant(input.agency_id, context);
  }
  const agencyId = input.agency_id || (await homeAgencyId(context));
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

/**
 * The agency a client opens under when none was asked for: the one marked as
 * default on the Agencies page, else the organization's first.
 */
async function homeAgencyId({
  supabase,
  tenantId,
}: ClientToolContext): Promise<string | null> {
  const { data, error } = await supabase.rpc("get_tenant_home_agency_id", {
    _tenant_id: tenantId,
  });
  if (error) {
    throw error;
  }
  return data;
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
