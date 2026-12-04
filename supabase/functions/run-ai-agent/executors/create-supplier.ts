import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolTextSchema } from "../tool-input-schemas.ts";
import { Constants } from "../../_shared/database.types.ts";
import type { Database } from "../../_shared/database.types.ts";

import type { ToolExecutionContext } from "../tool-context.ts";

type CreateSupplierArgs = {
  name: string;
  type?: string;
  phone?: string;
  email?: string;
};

/** Preserves the existing create_supplier executor and side-effect order. */
export async function executeCreateSupplier(
  args: CreateSupplierArgs,
  context: ToolExecutionContext,
) {
  const input = createSupplierInputSchema.parse(args);

  const { supabase, tenantId } = context;

  const { data, error } = await supabase
    .from("suppliers")
    .insert({
      name: input.name,
      type: input.type || "other",
      phone: input.phone || null,
      email: input.email || null,
      tenant_id: tenantId,
    } as Database["public"]["Tables"]["suppliers"]["Insert"])
    .select("id, name")
    .single();
  if (error) {
    throw error;
  }
  return { supplier_id: data.id, name: data.name };
}

/** Fields consumed by createSupplier; parse once before executing the tool. */
const createSupplierInputSchema = toolInputObjectSchema.pipe(
  z.object({
    name: optionalToolTextSchema.pipe(
      z.string({ required_error: "name is required" }),
    ),
    type: z.preprocess(
      (value) => value || undefined,
      z.enum(Constants.public.Enums.supplier_type).optional(),
    ),
    phone: optionalToolTextSchema,
    email: optionalToolTextSchema,
  }),
);
