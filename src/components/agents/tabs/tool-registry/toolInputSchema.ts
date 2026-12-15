import { z } from "zod";
import type { Json } from "../../../../integrations/supabase/types";

const schemaType = z.enum([
  "object",
  "array",
  "string",
  "number",
  "integer",
  "boolean",
  "null",
]);

type SchemaType = z.infer<typeof schemaType>;

/** JSON Schema keywords consumed by tool callers; extensions remain validated JSON. */
export type ToolInputSchema = {
  type?: SchemaType | Array<SchemaType>;
  properties?: Record<string, ToolInputSchema>;
  items?: ToolInputSchema;
  required?: Array<string>;
  description?: string;
  additionalProperties?: boolean | ToolInputSchema;
};

// Only extension keywords and literal defaults use the storage JSON boundary.
const jsonValue: z.ZodType<Json> = z.lazy(() =>
  z.union([
    z.string(),
    z.number().finite(),
    z.boolean(),
    z.null(),
    z.array(jsonValue),
    z.record(jsonValue),
  ]),
);

export const toolInputSchema: z.ZodType<ToolInputSchema> = z.lazy(() =>
  z
    .object({
      type: z.union([schemaType, z.array(schemaType)]).optional(),
      properties: z.record(toolInputSchema).optional(),
      items: toolInputSchema.optional(),
      required: z.array(z.string()).optional(),
      description: z.string().optional(),
      additionalProperties: z.union([z.boolean(), toolInputSchema]).optional(),
    })
    .catchall(jsonValue),
);

/** Reject invalid schema keywords before tool definitions reach storage or callers. */
export function readToolInputSchema(value: unknown): ToolInputSchema {
  return toolInputSchema.parse(value);
}
