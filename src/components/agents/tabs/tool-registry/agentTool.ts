import { z } from "zod";
import type { Json } from "@/integrations/supabase/types";

/** One `agent_tools` row as the registry edits it. */
export type AgentTool = {
  id?: string;
  tenant_id: string | null;
  name: string;
  display_name: string | null;
  category: string | null;
  description: string | null;
  input_schema: ToolInputSchema;
  handler_kind: "edge" | "internal" | "mcp";
  handler_ref: string | null;
  requires_approval: boolean;
  enabled: boolean;
};

export type ToolDraft = Omit<AgentTool, "handler_kind"> & {
  handler_kind: string;
};

const EMPTY_SCHEMA: ToolInputSchema = { type: "object", properties: {} };

export const EMPTY_TOOL: AgentTool = {
  tenant_id: "",
  name: "",
  display_name: "",
  category: "general",
  description: "",
  input_schema: EMPTY_SCHEMA,
  handler_kind: "edge",
  handler_ref: "",
  requires_approval: false,
  enabled: true,
};

const handlerKind = z.enum(["edge", "internal", "mcp"]);

/** Narrow selections without asserting that untrusted values are valid handlers. */
export function isHandlerKind(
  value: string,
): value is AgentTool["handler_kind"] {
  return handlerKind.safeParse(value).success;
}

/** Validate each stored definition before exposing the registry editor model. */
export function readAgentTool(
  row: Omit<
    AgentTool,
    "handler_kind" | "input_schema" | "enabled" | "requires_approval"
  > & {
    handler_kind: string;
    input_schema: unknown;
    enabled: boolean | null;
    requires_approval: boolean | null;
  },
): AgentTool {
  return {
    ...row,
    handler_kind: handlerKind.parse(row.handler_kind),
    input_schema: readToolInputSchema(row.input_schema ?? EMPTY_SCHEMA),
    enabled: row.enabled ?? false,
    requires_approval: row.requires_approval ?? false,
  };
}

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
type ToolSubschema = boolean | ToolInputSchema;

type ToolInputSchema = {
  type?: SchemaType | Array<SchemaType>;
  properties?: Record<string, ToolSubschema>;
  items?: ToolSubschema;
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

const subschema: z.ZodType<ToolSubschema> = z.lazy(() =>
  z.union([z.boolean(), toolInputSchema]),
);

const toolInputSchema: z.ZodType<ToolInputSchema> = z.lazy(() =>
  z
    .object({
      type: z.union([schemaType, z.array(schemaType)]).optional(),
      properties: z.record(subschema).optional(),
      items: subschema.optional(),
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

/** Reject invalid schema keywords before tool definitions reach storage or callers. */
export function readToolInputSchema(value: unknown): ToolInputSchema {
  return toolInputSchema.parse(value);
}
