import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { ToolDraft } from "./agentTool";
import { toolRegistryErrorMessage } from "./tool-registry-errors";
import {
  deleteTool,
  listTools,
  saveTool,
  setToolEnabled,
} from "./tool-registry-mutations";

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
    }) => saveTool(tool, schemaText, tenantId, tool.id),
    onSuccess: () => {
      invalidate();
      toast.success("נשמר");
      onSaved();
    },
    onError: (e: unknown) => toast.error(toolRegistryErrorMessage(e)),
  });

  const remove = useMutation({
    mutationFn: deleteTool,
    onSuccess: () => {
      invalidate();
      toast.success("נמחק");
    },
    onError: (e: unknown) => toast.error(toolRegistryErrorMessage(e)),
  });

  const toggleEnabled = useMutation({
    mutationFn: setToolEnabled,
    onSuccess: () => invalidate(),
    onError: (e: unknown) => toast.error(toolRegistryErrorMessage(e)),
  });

  return { toolsQuery, save, remove, toggleEnabled };
}

export { toToolPayload, toToolUpdatePayload } from "./tool-registry-mutations";
