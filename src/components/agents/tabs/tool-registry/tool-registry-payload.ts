import type {
  Json,
  TablesInsert,
  TablesUpdate,
} from "@/integrations/supabase/types";
import {
  readAgentTool,
  type ToolDraft,
  readToolInputSchema,
  EMPTY_TOOL,
} from "./agentTool";

export function toToolPayload(
  tool: ToolDraft,
  schemaText: string,
  tenantId: string | undefined,
) {
  const parsed = readAgentTool({ ...tool, ...parseSchemaFields(schemaText) });

  return {
    ...parsed,
    tenant_id: tenantId,
    input_schema: parsed.input_schema as Json,
    category: tool.category ?? "general",
    handler_ref: tool.handler_ref || null,
    display_name: tool.display_name || tool.name,
  } satisfies TablesInsert<"agent_tools">;
}

export function toToolUpdatePayload(tool: ToolDraft, schemaText: string) {
  const parsed = readAgentTool({ ...tool, ...parseSchemaFields(schemaText) });

  return {
    name: parsed.name,
    display_name: parsed.display_name || parsed.name,
    category: tool.category ?? "general",
    description: parsed.description,
    input_schema: parsed.input_schema as Json,
    handler_kind: parsed.handler_kind,
    handler_ref: tool.handler_ref || null,
    requires_approval: parsed.requires_approval,
    enabled: parsed.enabled,
  } satisfies TablesUpdate<"agent_tools">;
}

function parseSchemaFields(schemaText: string) {
  let decoded: unknown;
  try {
    decoded = schemaText ? JSON.parse(schemaText) : EMPTY_TOOL.input_schema;
  } catch {
    throw new Error("Input schema אינו JSON תקין");
  }

  return { input_schema: readToolInputSchema(decoded) };
}
