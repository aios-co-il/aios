import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

/** What `mcp-connect` answers: the server's tools and connection state. */
type McpConnectResult = {
  error?: string;
  state?: string;
  tools?: Array<unknown>;
};

/** A new connection as the dialog fills it. */
export type McpConnectDraft = { name: string; url: string; bearer: string };

/**
 * Connect, resync and disconnect for one agent's MCP connections in the
 * current tenant; each refetches the list after it succeeds.
 */
export function useMcpConnectionWrites(
  agentId: string,
  tenantId: string | null,
) {
  const qc = useQueryClient();

  /** Refetch the connection list. */
  function invalidate() {
    return qc.invalidateQueries({
      queryKey: ["mcp-connections", agentId, tenantId],
    });
  }

  const connect = useMutation({
    mutationFn: (draft: McpConnectDraft) =>
      invokeMcpConnect({
        tenant_id: tenantId,
        agent_id: agentId,
        name: draft.name,
        url: draft.url,
        bearer_token: draft.bearer || undefined,
      }),
    onSuccess: (d) => {
      toast.success(`חובר! ${d?.tools?.length ?? 0} כלים זמינים`);
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const resync = useMutation({
    mutationFn: (conn: { id: string; name: string }) =>
      invokeMcpConnect({
        resync_from_secret: true,
        tenant_id: tenantId,
        name: conn.name,
        connection_id: conn.id,
      }),
    onSuccess: (d) => {
      toast.success(
        `סונכרן מחדש — ${d?.state ?? "ready"}, ${(d?.tools ?? []).length} כלים`,
      );
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const disconnect = useMutation({
    mutationFn: deleteConnection,
    onSuccess: () => invalidate(),
  });

  return { connect, resync, disconnect };
}

/** Call `mcp-connect`; an `error` in its answer is thrown too. */
async function invokeMcpConnect(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke<McpConnectResult>(
    "mcp-connect",
    { body },
  );
  if (error) {
    throw error;
  }
  if (data?.error) {
    throw new Error(data.error);
  }
  return data;
}

/** Delete one connection. */
async function deleteConnection(id: string) {
  const { error } = await supabase
    .from("agent_mcp_connections")
    .delete()
    .eq("id", id);
  if (error) {
    throw error;
  }
}
