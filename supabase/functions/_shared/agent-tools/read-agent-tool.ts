import { z } from "npm:zod@3.25.76";

const handlerKind = z.enum(["edge", "internal", "mcp"]);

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

type ToolSubschema = boolean | ToolInputSchema;

export type ToolInputSchema = {
  type?: SchemaType | Array<SchemaType>;
  properties?: Record<string, ToolSubschema>;
  items?: ToolSubschema | Array<ToolSubschema>;
  anyOf?: Array<ToolSubschema>;
  allOf?: Array<ToolSubschema>;
  oneOf?: Array<ToolSubschema>;
  prefixItems?: Array<ToolSubschema>;
  $defs?: Record<string, ToolSubschema>;
  definitions?: Record<string, ToolSubschema>;
  patternProperties?: Record<string, ToolSubschema>;
  dependentSchemas?: Record<string, ToolSubschema>;
  not?: ToolSubschema;
  if?: ToolSubschema;
  then?: ToolSubschema;
  else?: ToolSubschema;
  contains?: ToolSubschema;
  propertyNames?: ToolSubschema;
  unevaluatedProperties?: ToolSubschema;
  unevaluatedItems?: ToolSubschema;
  required?: Array<string>;
  description?: string;
  additionalProperties?: ToolSubschema;
  [key: string]: unknown;
};

/** One enabled `agent_tools` row safe to expose to the model. */
export type AgentToolRow = {
  id: string;
  name: string;
  display_name: string | null;
  description: string | null;
  input_schema: ToolInputSchema;
  handler_kind: "edge" | "internal" | "mcp";
  handler_ref: string | null;
  requires_approval: boolean;
  enabled: boolean;
  tenant_id: string | null;
};

const jsonValue: z.ZodType<unknown> = z.lazy(() =>
  z.union([
    z.string(),
    z.number().finite(),
    z.boolean(),
    z.null(),
    z.array(jsonValue),
    z.record(jsonValue),
  ]),
);

const subschema: z.ZodType<ToolSubschema> = z.lazy(() =>
  z.union([z.boolean(), toolInputSchema]),
);

const toolInputSchema: z.ZodType<ToolInputSchema> = z.lazy(() =>
  z
    .object({
      type: z.union([schemaType, z.array(schemaType)]).optional(),
      properties: z.record(subschema).optional(),
      items: z.union([subschema, z.array(subschema)]).optional(),
      anyOf: z.array(subschema).optional(),
      allOf: z.array(subschema).optional(),
      oneOf: z.array(subschema).optional(),
      prefixItems: z.array(subschema).optional(),
      $defs: z.record(subschema).optional(),
      definitions: z.record(subschema).optional(),
      patternProperties: z.record(subschema).optional(),
      dependentSchemas: z.record(subschema).optional(),
      not: subschema.optional(),
      if: subschema.optional(),
      then: subschema.optional(),
      else: subschema.optional(),
      contains: subschema.optional(),
      propertyNames: subschema.optional(),
      unevaluatedProperties: subschema.optional(),
      unevaluatedItems: subschema.optional(),
      required: z.array(z.string()).optional(),
      description: z.string().optional(),
      additionalProperties: subschema.optional(),
    })
    .catchall(jsonValue),
);

const EMPTY_SCHEMA: ToolInputSchema = { type: "object", properties: {} };

const storedToolRowSchema = z.object({
  id: z.string().uuid(),
  tenant_id: z.string().uuid().nullable(),
  name: z.string().min(1),
  display_name: z.string().nullable(),
  description: z.string().nullable(),
  input_schema: z.unknown(),
  handler_kind: z.string(),
  handler_ref: z.string().nullable(),
  requires_approval: z.boolean().nullable(),
  enabled: z.boolean().nullable(),
});

/** Validate a stored tool row; returns null when the row must be skipped. */
export function readStoredAgentToolRow(row: unknown): AgentToolRow | null {
  const parsed = storedToolRowSchema.safeParse(row);
  if (!parsed.success) {
    return null;
  }
  const kind = handlerKind.safeParse(parsed.data.handler_kind);
  if (!kind.success) {
    return null;
  }
  const schema = toolInputSchema.safeParse(
    parsed.data.input_schema ?? EMPTY_SCHEMA,
  );
  if (!schema.success) {
    return null;
  }
  return {
    id: parsed.data.id,
    tenant_id: parsed.data.tenant_id,
    name: parsed.data.name,
    display_name: parsed.data.display_name,
    description: parsed.data.description,
    input_schema: schema.data,
    handler_kind: kind.data,
    handler_ref: parsed.data.handler_ref,
    requires_approval: parsed.data.requires_approval ?? false,
    enabled: parsed.data.enabled ?? false,
  };
}

/** Exported for the registry UI (same rules as the server). */
export function readToolInputSchema(value: unknown): ToolInputSchema {
  return toolInputSchema.parse(value);
}

export function isHandlerKind(
  value: string,
): value is AgentToolRow["handler_kind"] {
  return handlerKind.safeParse(value).success;
}
