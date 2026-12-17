import type { DbClient } from "../_shared/supabase-clients.ts";
import type { ToolRow, RuntimeTool } from "./rows.ts";

/** Read enabled tenant or global tool definitions. */
export async function loadTools(
  supabase: DbClient,
  tenantId: string,
): Promise<Array<ToolRow>> {
  const { data } = await supabase
    .from("agent_tools")
    .select("*")
    .or(`tenant_id.eq.${tenantId},tenant_id.is.null`)
    .eq("enabled", true);
  return data ?? [];
}

/** Describe registered tools in the provider's function-call format. */
export function buildOpenAITools(tools: Array<RuntimeTool>) {
  return tools.map((t) => ({
    type: "function",
    function: {
      name: t.name,
      description: t.description ?? t.display_name ?? t.name,
      parameters: t.input_schema ?? { type: "object", properties: {} },
    },
  }));
}
