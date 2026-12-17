import type { Json, TablesInsert } from "@/integrations/supabase/types";

/** One `agent_tools` row as the registry edits it. */
export type AgentTool = {
  id?: string;
  tenant_id: string | null;
  name: string;
  display_name: string | null;
  category: string | null;
  description: string | null;
  input_schema: Json;
  handler_kind: "edge" | "internal" | "mcp";
  handler_ref: string | null;
  requires_approval: boolean;
  enabled: boolean;
};

const EMPTY_SCHEMA = { type: "object", properties: {} };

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
  let parsedSchema: Json;
  try {
    parsedSchema = schemaText ? JSON.parse(schemaText) : EMPTY_SCHEMA;
  } catch {
    throw new Error("Input schema אינו JSON תקין");
  }
  return {
    ...tool,
    tenant_id: tenantId,
    input_schema: parsedSchema,
    handler_ref: tool.handler_ref || null,
    display_name: tool.display_name || tool.name,
  } as TablesInsert<"agent_tools">;
}
