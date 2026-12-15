import { z } from "zod";
import type {
  Json,
  TablesInsert,
} from "../../../../integrations/supabase/types";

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

/** The tools grouped by category, in the order they arrive. */
export function groupByCategory(tools: Array<AgentTool>) {
  const byCategory: Record<string, Array<AgentTool>> = {};
  for (const tool of tools) {
    const category = tool.category || "general";
    (byCategory[category] ||= []).push(tool);
  }

  return byCategory;
}

/** The schema text the editor starts with. */
export function schemaTextOf(tool: AgentTool) {
  return JSON.stringify(tool.input_schema ?? EMPTY_SCHEMA, null, 2);
}

/**
 * The row to write: always stamped with the current tenant, the edited JSON
 * schema parsed (empty text means an empty object schema).
 */
export function toToolPayload(
  tool: AgentTool,
  schemaText: string,
  tenantId: string | undefined,
) {
  let decoded: unknown;
  try {
    decoded = schemaText ? JSON.parse(schemaText) : EMPTY_SCHEMA;
  } catch {
    throw new Error("Input schema אינו JSON תקין");
  }

  const parsedSchema = readToolInputSchema(decoded);

  return {
    ...tool,
    tenant_id: tenantId,
    input_schema: parsedSchema,
    category: tool.category ?? "general",
    handler_ref: tool.handler_ref || null,
    display_name: tool.display_name || tool.name,
  } satisfies TablesInsert<"agent_tools">;
}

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
type ToolInputSchema = {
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

const toolInputSchema: z.ZodType<ToolInputSchema> = z.lazy(() =>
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
function readToolInputSchema(value: unknown): ToolInputSchema {
  return toolInputSchema.parse(value);
}
