import type { TablesInsert, TablesUpdate } from "@/integrations/supabase/types";
import { supabase } from "@/integrations/supabase/client";
import {
  readAgentTool,
  type AgentTool,
  type ToolDraft,
  readToolInputSchema,
  EMPTY_TOOL,
} from "./agentTool";

const NO_ROW_CHANGED =
  "לא בוצע שינוי — ייתכן שהכלי נמחק, שאין הרשאה, או שהנתונים לא השתנו.";

/** The tenant's tools plus the global ones, by category then name. */
export async function listTools(tenantId: string | undefined) {
  const { data, error } = await supabase
    .from("agent_tools")
    .select("*")
    .or(`tenant_id.eq.${tenantId},tenant_id.is.null`)
    .order("category")
    .order("name");
  if (error) {
    throw error;
  }

  const tools: Array<AgentTool> = [];
  const invalidTools: Array<
    Pick<
      NonNullable<typeof data>[number],
      "id" | "name" | "tenant_id" | "enabled"
    > & { draft: ToolDraft; schemaText: string }
  > = [];
  for (const row of data ?? []) {
    try {
      tools.push(readAgentTool(row));
    } catch {
      console.warn("Invalid stored tool definition", { id: row.id });
      invalidTools.push({
        id: row.id,
        name: row.name,
        tenant_id: row.tenant_id,
        enabled: row.enabled,
        draft: {
          ...row,
          input_schema: EMPTY_TOOL.input_schema,
          enabled: row.enabled ?? false,
          requires_approval: row.requires_approval ?? false,
        },
        schemaText: JSON.stringify(row.input_schema, null, 2),
      });
    }
  }

  return { tools, invalidTools };
}

/** Update the row with `id`, or insert a new one. */
export async function saveTool(
  tool: ToolDraft,
  schemaText: string,
  tenantId: string | undefined,
  id: string | undefined,
) {
  if (id) {
    const { data, error } = await supabase
      .from("agent_tools")
      .update(toToolUpdatePayload(tool, schemaText))
      .eq("id", id)
      .select("id");
    if (error) {
      throw error;
    }
    if (!data?.length) {
      throw new Error(NO_ROW_CHANGED);
    }
    return;
  }
  const { data, error } = await supabase
    .from("agent_tools")
    .insert(toToolPayload(tool, schemaText, tenantId))
    .select("id");
  if (error) {
    throw error;
  }
  if (!data?.length) {
    throw new Error(NO_ROW_CHANGED);
  }
}

/** Delete one tool. */
export async function deleteTool(id: string) {
  const { data, error } = await supabase
    .from("agent_tools")
    .delete()
    .eq("id", id)
    .select("id");
  if (error) {
    throw error;
  }
  if (!data?.length) {
    throw new Error(NO_ROW_CHANGED);
  }
}

/** Switch one tool on or off. */
export async function setToolEnabled({
  id,
  enabled,
}: {
  id: string;
  enabled: boolean;
}) {
  const { data, error } = await supabase
    .from("agent_tools")
    .update({ enabled })
    .eq("id", id)
    .select("id");
  if (error) {
    throw error;
  }
  if (!data?.length) {
    throw new Error(NO_ROW_CHANGED);
  }
}

export function toToolPayload(
  tool: ToolDraft,
  schemaText: string,
  tenantId: string | undefined,
) {
  const parsed = readAgentTool({ ...tool, ...parseSchemaFields(schemaText) });

  return {
    ...parsed,
    tenant_id: tenantId,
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
    input_schema: parsed.input_schema,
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
