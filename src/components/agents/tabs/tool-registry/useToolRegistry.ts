import type { TablesInsert } from "@/integrations/supabase/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  readAgentTool,
  type AgentTool,
  type ToolDraft,
  readToolInputSchema,
  EMPTY_TOOL,
} from "./agentTool";

/**
 * The tenant's tools plus the global ones (`tenant_id` null), and the writes
 * on the tenant's own rows: save, delete, switch on/off.
 */
export function useToolRegistry(
  tenantId: string | undefined,
  onSaved: () => void,
) {
  const qc = useQueryClient();
  const queryKey = ["agent-tools-registry", tenantId];
  const toolsQuery = useQuery({
    queryKey,
    enabled: !!tenantId,
    queryFn: () => listTools(tenantId),
  });

  /** Refetch the list after a write. */
  function invalidate() {
    return qc.invalidateQueries({ queryKey });
  }

  const save = useMutation({
    mutationFn: ({
      tool,
      schemaText,
    }: {
      tool: ToolDraft;
      schemaText: string;
    }) => saveTool(toToolPayload(tool, schemaText, tenantId), tool.id),
    onSuccess: () => {
      invalidate();
      toast.success("נשמר");
      onSaved();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: deleteTool,
    onSuccess: () => {
      invalidate();
      toast.success("נמחק");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleEnabled = useMutation({
    mutationFn: setToolEnabled,
    onSuccess: () => invalidate(),
    onError: (error: Error) => toast.error(error.message),
  });

  return { toolsQuery, save, remove, toggleEnabled };
}

/** The tenant's tools and the global ones, by category then name. */
async function listTools(tenantId: string | undefined) {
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
async function saveTool(
  payload: ReturnType<typeof toToolPayload>,
  id: string | undefined,
) {
  const { error } = id
    ? await supabase.from("agent_tools").update(payload).eq("id", id)
    : await supabase.from("agent_tools").insert(payload);
  if (error) {
    throw error;
  }
}

/** Delete one tool. */
async function deleteTool(id: string) {
  const { error } = await supabase.from("agent_tools").delete().eq("id", id);
  if (error) {
    throw error;
  }
}

/** Switch one tool on or off. */
async function setToolEnabled({
  id,
  enabled,
}: {
  id: string;
  enabled: boolean;
}) {
  const { error } = await supabase
    .from("agent_tools")
    .update({ enabled })
    .eq("id", id);
  if (error) {
    throw error;
  }
}

/**
 * The row to write: always stamped with the current tenant, the edited JSON
 * schema parsed (empty text means an empty object schema).
 */
export function toToolPayload(
  tool: ToolDraft,
  schemaText: string,
  tenantId: string | undefined,
) {
  let decoded: unknown;
  try {
    decoded = schemaText ? JSON.parse(schemaText) : EMPTY_TOOL.input_schema;
  } catch {
    throw new Error("Input schema אינו JSON תקין");
  }

  const parsedSchema = readToolInputSchema(decoded);

  return {
    ...readAgentTool({ ...tool, input_schema: parsedSchema }),
    tenant_id: tenantId,
    input_schema: parsedSchema,
    category: tool.category ?? "general",
    handler_ref: tool.handler_ref || null,
    display_name: tool.display_name || tool.name,
  } satisfies TablesInsert<"agent_tools">;
}
