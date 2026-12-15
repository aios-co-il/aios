import { z } from "zod";
import { CheckCircle2, RefreshCw, Trash2, Wrench, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { Tables } from "@/integrations/supabase/types";
import { isSupabaseFunctionUrl } from "@functions/_shared/public-api/hosts.ts";

/**
 * One connection: state, URL, last error, tool count and (when ready) the
 * first 12 tool names. Servers on our own functions host can resync their
 * bearer from Edge secrets.
 */
export function McpConnectionCard({
  connection,
  resyncing,
  onResync,
  onDisconnect,
}: {
  connection: Tables<"agent_mcp_connections">;
  resyncing: boolean;
  onResync: () => void;
  onDisconnect: () => void;
}) {
  const tools = readMcpTools(connection.available_tools);
  const ready = connection.state === "ready";
  const canResync = isSupabaseFunctionUrl(
    connection.url ?? "",
    import.meta.env.VITE_SUPABASE_URL,
  );

  return (
    <Card className="p-3">
      <div className="flex items-center gap-3">
        {ready ? (
          <CheckCircle2 className="h-5 w-5 text-green-500" />
        ) : (
          <XCircle className="h-5 w-5 text-destructive" />
        )}
        <div className="flex-1 min-w-0">
          <div className="font-medium">{connection.name}</div>
          <div className="text-xs text-muted-foreground truncate" dir="ltr">
            {connection.url}
          </div>
          {connection.last_error && (
            <div className="text-xs text-destructive truncate">
              {connection.last_error}
            </div>
          )}
        </div>
        <Badge variant={ready ? "default" : "destructive"}>
          {connection.state}
        </Badge>
        <Badge variant="outline">
          <Wrench className="h-3 w-3 me-1" />
          {tools.length}
        </Badge>
        {canResync && (
          <Button
            variant="ghost"
            size="icon"
            title="סנכרן bearer מסודות Edge"
            disabled={resyncing}
            onClick={onResync}
          >
            <RefreshCw
              className={`h-4 w-4${resyncing ? " animate-spin" : ""}`}
            />
          </Button>
        )}
        <Button variant="ghost" size="icon" onClick={onDisconnect}>
          <Trash2 className="h-4 w-4 text-destructive" />
        </Button>
      </div>
      {ready && tools.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1 ps-8">
          {tools.slice(0, 12).map((t) => (
            <Badge key={t.name} variant="secondary" className="text-xs">
              {t.name}
            </Badge>
          ))}
        </div>
      )}
    </Card>
  );
}

const text = z
  .string()
  .nullish()
  .transform((value) => value ?? undefined)
  .catch((ctx) => {
    console.warn("Rejected MCP tool field", {
      paths: ctx.error.issues.map((issue) => issue.path),
    });
    return undefined;
  });

const mcpTool = z.object({ name: z.string(), description: text });

/** A named MCP tool is the unit displayed by the connection panel. */
function readMcpTools(value: unknown) {
  return z
    .array(z.unknown())
    .catch((ctx) => {
      if (ctx.input != null) {
        console.warn("Rejected MCP tool list", {
          paths: ctx.error.issues.map((issue) => issue.path),
        });
      }
      return [];
    })
    .parse(value)
    .flatMap((raw, index) => {
      const p = mcpTool.safeParse(raw);

      if (!p.success) {
        console.warn("Rejected MCP tool", {
          index,
          paths: p.error.issues.map((issue) => issue.path),
        });
        return [];
      }

      return [p.data];
    });
}
