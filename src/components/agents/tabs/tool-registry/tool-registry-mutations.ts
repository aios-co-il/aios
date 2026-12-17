import { supabase } from "@/integrations/supabase/client";
import {
  readAgentTool,
  type AgentTool,
  type ToolDraft,
  EMPTY_TOOL,
} from "./agentTool";
import { toToolPayload, toToolUpdatePayload } from "./tool-registry-payload";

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
