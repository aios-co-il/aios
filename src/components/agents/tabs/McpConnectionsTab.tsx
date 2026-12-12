import { Plug } from "lucide-react";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { useMcpConnections } from "./agentReadQueries";
import { McpConnectDialog } from "./mcp-connections/McpConnectDialog";
import { McpConnectionCard } from "./mcp-connections/McpConnectionCard";
import { useMcpConnectionWrites } from "./mcp-connections/useMcpConnectionWrites";

/** The agent's MCP servers in the current tenant, with connect and remove. */
export function McpConnectionsTab({ agent }: { agent: { id: string } }) {
  const { tenantId } = useCurrentTenant();
  const { data: conns } = useMcpConnections(agent.id, tenantId);
  const { connect, resync, disconnect } = useMcpConnectionWrites(
    agent.id,
    tenantId,
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Plug className="h-5 w-5" />
          <h3 className="text-lg font-semibold">MCP Connections</h3>
        </div>
        <McpConnectDialog
          connecting={connect.isPending}
          onConnect={(draft, done) =>
            connect.mutate(draft, { onSuccess: done })
          }
        />
      </div>

      <div className="space-y-2">
        {(conns ?? []).map((c) => (
          <McpConnectionCard
            key={c.id}
            connection={c}
            resyncing={resync.isPending}
            onResync={() => resync.mutate({ id: c.id, name: c.name })}
            onDisconnect={() => disconnect.mutate(c.id)}
          />
        ))}
        {!conns?.length && (
          <p className="text-sm text-muted-foreground text-center py-6">
            אין חיבורי MCP. הוסף אחד למעלה.
          </p>
        )}
      </div>
    </div>
  );
}
