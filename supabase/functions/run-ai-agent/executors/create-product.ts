import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import {
  optionalToolTextSchema,
  optionalToolNumberSchema,
} from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

type CreateProductArgs = {
  name: string;
  description?: string;
  price: number;
};

/** Preserves the existing create_product executor and side-effect order. */
export async function executeCreateProduct(
  args: CreateProductArgs,
  context: ToolExecutionContext,
) {
  const input = createProductInputSchema.parse(args);

  const { supabase, tenantId } = context;

  const { data, error } = await supabase
    .from("products")
    .insert({
      name: input.name,
      description: input.description || null,
      price: input.price,
      active: true,
      tenant_id: tenantId,
    })
    .select("id, name, price")
    .single();
  if (error) {
    throw error;
  }
  return { product_id: data.id, name: data.name, price: data.price };
}

/** Fields consumed by createProduct; parse once before executing the tool. */
const createProductInputSchema = toolInputObjectSchema.pipe(
  z.object({
    name: optionalToolTextSchema.pipe(
      z.string({ required_error: "name is required" }),
    ),
    description: optionalToolTextSchema,
    price: optionalToolNumberSchema,
  }),
);
