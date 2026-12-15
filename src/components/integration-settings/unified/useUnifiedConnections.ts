import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

/** An integration enabled in the Unified.to workspace. */
export interface WorkspaceIntegration {
  name: string;
  type: string;
  icon_url: string | null;
  categories: Array<string>;
}

/** A connection unified-connections lists for the tenant. */
export interface UnifiedConnection {
  id: string;
  integration_type: string;
  settings?: {
    integration_name?: string;
    unified_category?: string;
    connected_at?: string;
  } | null;
}

/** Call unified-connections and throw its transport error. */
async function invokeUnified(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke(
    "unified-connections",
    { body },
  );
  if (error) {
    throw error;
  }
  return data;
}

/** Whether a connection is for this workspace integration. */
export function isConnectionFor(
  conn: UnifiedConnection,
  integration: WorkspaceIntegration,
) {
  const name = conn.settings?.integration_name;
  return name === integration.type || name === integration.name;
}

/** The tenant's Unified.to connections, the workspace's integrations, and delete. */
export function useUnifiedConnections(tenantId: string | null | undefined) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const connections = useQuery({
    queryKey: ["unified-connections", tenantId],
    queryFn: async () =>
      ((await invokeUnified({ action: "list", tenant_id: tenantId }))
        ?.connections || []) as Array<UnifiedConnection>,
    enabled: !!tenantId,
  });
  const workspace = useQuery({
    queryKey: ["unified-workspace-integrations", tenantId],
    queryFn: async () =>
      ((
        await invokeUnified({
          action: "list_workspace_integrations",
          tenant_id: tenantId,
        })
      )?.integrations || []) as Array<WorkspaceIntegration>,
    enabled: !!tenantId,
  });

  /** Remove one connection and refresh the list. */
  async function remove(connectionId: string) {
    try {
      await invokeUnified({
        action: "delete",
        tenant_id: tenantId,
        connection_id: connectionId,
      });
      toast({ title: "החיבור נותק בהצלחה" });
      queryClient.invalidateQueries({
        queryKey: ["unified-connections", tenantId],
      });
    } catch (error) {
      toast({
        title: "שגיאה בניתוק",
        description: (error as Error).message,
        variant: "destructive",
      });
    }
  }

  return {
    active: connections.data || [],
    activeLoading: connections.isLoading,
    available: workspace.data || [],
    availableLoading: workspace.isLoading,
    remove,
  };
}

export type UnifiedState = ReturnType<typeof useUnifiedConnections>;
