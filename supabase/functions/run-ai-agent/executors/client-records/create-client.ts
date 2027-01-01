import { z } from "npm:zod@3.25.76";
import {
  toolInputObjectSchema,
  optionalToolTextSchema,
  nullableToolTextSchema,
} from "../../tool-input-schemas.ts";
import type { ClientFields, ClientToolContext } from "../client-contracts.ts";
import { assertAgencyOfTenant } from "./assert-agency.ts";
import { assignRequester } from "./assign-requester.ts";
import { requestAssignment } from "./request-access.ts";
import { similarClientWarning } from "./similar-clients.ts";

/**
 * Creates a client under the requested agency, or the organization's default,
 * and assigns it to the person who asked. Opens nothing when the organization
 * has a similar client, until the person confirms (open_anyway) or asks to be
 * assigned to the existing one instead (request_assignment).
 */
export async function executeCreateClient(
  args: ClientFields & {
    name: string;
    agency_id?: string;
    open_anyway?: boolean;
    request_assignment?: boolean;
  },
  context: ClientToolContext,
) {
  const { supabase, tenantId } = context;
  const input = createClientInputSchema.parse(args);

  if (input.request_assignment) {
    return requestAssignment(input, context);
  }

  if (input.agency_id) {
    await assertAgencyOfTenant(input.agency_id, context);
  }
  const agencyId = input.agency_id || (await homeAgencyId(context));
  if (agencyId == null) {
    throw new Error("clients.agency_id is required");
  }
  if (!input.open_anyway) {
    const warning = await similarClientWarning(input, context);
    if (warning) {
      return warning;
    }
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
  const assigned = await assignRequester(data.id, context);
  return { client_id: data.id, name: data.name, status: data.status, assigned };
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
    open_anyway: z.boolean().nullish(),
    request_assignment: z.boolean().nullish(),
  }),
);
