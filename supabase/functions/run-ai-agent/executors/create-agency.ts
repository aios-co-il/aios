import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolTextSchema } from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

type CreateAgencyArgs = {
  name: string;
  contact_name?: string;
  phone?: string;
  email?: string;
};

/** Preserves the existing create_agency executor and side-effect order. */
export async function executeCreateAgency(
  args: CreateAgencyArgs,
  context: ToolExecutionContext,
) {
  const input = createAgencyInputSchema.parse(args);

  const { supabase, tenantId } = context;

  const { data, error } = await supabase
    .from("agencies")
    .insert({
      name: input.name,
      contact_name: input.contact_name || null,
      phone: input.phone || null,
      email: input.email || null,
      tenant_id: tenantId,
    })
    .select("id, name")
    .single();
  if (error) {
    throw error;
  }
  return { agency_id: data.id, name: data.name };
}

/** Fields consumed by createAgency; parse once before executing the tool. */
const createAgencyInputSchema = toolInputObjectSchema.pipe(
  z.object({
    name: optionalToolTextSchema.pipe(
      z.string({ required_error: "name is required" }),
    ),
    contact_name: optionalToolTextSchema,
    phone: optionalToolTextSchema,
    email: optionalToolTextSchema,
  }),
);
