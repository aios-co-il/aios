import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import {
  optionalToolTextSchema,
  toolStringListSchema,
} from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

type CreateCampaignerArgs = {
  full_name: string;
  phone?: string;
  email?: string;
  role?: Array<string>;
};

/** Preserves the existing create_campaigner executor and side-effect order. */
export async function executeCreateCampaigner(
  args: CreateCampaignerArgs,
  context: ToolExecutionContext,
) {
  const input = createCampaignerInputSchema.parse(args);

  const { supabase, tenantId } = context;

  const { data, error } = await supabase
    .from("campaigners")
    .insert({
      full_name: input.full_name,
      phone: input.phone || null,
      email: input.email || null,
      role: input.role || null,
      tenant_id: tenantId,
    })
    .select("id, full_name")
    .single();
  if (error) {
    throw error;
  }
  return { campaigner_id: data.id, full_name: data.full_name };
}

/** Fields consumed by createCampaigner; parse once before executing the tool. */
const createCampaignerInputSchema = toolInputObjectSchema.pipe(
  z.object({
    full_name: optionalToolTextSchema.pipe(
      z.string({ required_error: "full_name is required" }),
    ),
    phone: optionalToolTextSchema,
    email: optionalToolTextSchema,
    role: toolStringListSchema,
  }),
);
