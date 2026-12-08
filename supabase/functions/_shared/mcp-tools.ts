// MCP tools loader for run-ai-agent.
// Loads ready MCP connections (tenant + optional agent scope) and exposes
// AI-Gateway compatible tool definitions plus per-tool executors that call
// the remote MCP server via JSON-RPC over HTTP.

import {
  isMcpAuthError,
  isMcpTimeoutError,
  mcpJsonRpc,
  resyncInternalMcpBearer,
} from "./mcp-bearer.ts";
import {
  codingAgentDispatchTimeoutResult,
  isCodingAgentDispatchTool,
} from "./mcp-dispatch-timeout.ts";

export interface McpLoaded {
  toolDefs: Array<{ name: string; description?: string; parameters: any }>;
  executors: Map<string, (args: any) => Promise<any>>;
  connectionsCount: number;
}

interface McpConnRow {
  id: string;
  name: string;
  url: string;
  state: string;
  oauth_tokens: any;
  available_tools: any;
  updated_at?: string | null;
  last_error?: string | null;
}

// A connection's tool list rarely changes; reusing the stored list for a few minutes saves a
// live tools/list round trip per connection on every Carmen message (AIO-509).
export const MCP_TOOLS_FRESH_MS = 10 * 60 * 1000;

/**
 * Whether the stored tool list is recent enough to use without asking the server again. A
 * recent failed listing counts too, so a broken server is asked again only once the window
 * passes, not on every Carmen message.
 */
export function storedToolsAreFresh(
  conn: Pick<McpConnRow, "available_tools" | "updated_at" | "last_error">,
  now: number = Date.now(),
): boolean {
  const hasTools =
    Array.isArray(conn.available_tools) && conn.available_tools.length > 0;
  if (!hasTools && !conn.last_error) {
    return false;
  }
  const updated = conn.updated_at ? Date.parse(conn.updated_at) : NaN;
  return Number.isFinite(updated) && now - updated < MCP_TOOLS_FRESH_MS;
}

function sanitizeToolName(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 60);
}

async function callMcpWithResync(
  supabase: any,
  conn: McpConnRow,
  tenantId: string,
  method: string,
  params: any = {},
  id = 1,
): Promise<{ resp: any; bearer: string | undefined }> {
  let bearer = conn.oauth_tokens?.bearer as string | undefined;
  try {
    return {
      resp: await mcpJsonRpc(conn.url, bearer, method, params, id),
      bearer,
    };
  } catch (e) {
    if (!isMcpAuthError(e)) {
      throw e;
    }
    console.warn(
      `[mcp-tools] ${method} auth failed for ${conn.name}, resyncing bearer from edge secret`,
    );
    const resynced = await resyncInternalMcpBearer(supabase, {
      id: conn.id,
      name: conn.name,
      url: conn.url,
      tenant_id: tenantId,
    });
    if (!resynced?.bearer) {
      throw e;
    }
    bearer = resynced.bearer;
    conn.oauth_tokens = { bearer };
    conn.available_tools = resynced.tools;
    conn.state = resynced.state;
    return {
      resp: await mcpJsonRpc(conn.url, bearer, method, params, id),
      bearer,
    };
  }
}

/**
 * A connection's tools: the stored list while it is fresh, else a live tools/list (stored
 * list as the fallback). `live` says whether the server answered, so only a real answer
 * refreshes the stored copy and its timestamp.
 */
async function toolsForConnection(
  supabase: any,
  tenantId: string,
  conn: McpConnRow,
): Promise<{ tools: Array<any>; live: boolean; failed?: string }> {
  const cached = Array.isArray(conn.available_tools)
    ? conn.available_tools
    : [];
  if (storedToolsAreFresh(conn)) {
    return { tools: cached, live: false };
  }
  let failed = "tools/list returned no tools";
  try {
    const { resp } = await callMcpWithResync(
      supabase,
      conn,
      tenantId,
      "tools/list",
    );
    const live = resp?.result?.tools;
    if (Array.isArray(live) && live.length > 0) {
      return { tools: live, live: true };
    }
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    failed = `tools/list: ${message.slice(0, 300)}`;
    console.warn(
      `[mcp-tools] tools/list failed for ${conn.name}:`,
      (e as any)?.message ?? e,
    );
  }
  return { tools: cached, live: false, failed };
}

export async function loadMcpTools(
  supabase: any,
  tenantId: string,
  agentId?: string | null,
  disabledIntegrations: Array<string> = [],
): Promise<McpLoaded> {
  const empty: McpLoaded = {
    toolDefs: [],
    executors: new Map(),
    connectionsCount: 0,
  };
  if (!tenantId) {
    return empty;
  }
  const disabledSet = new Set(
    (disabledIntegrations || []).map((s) => String(s)),
  );

  let q = supabase
    .from("agent_mcp_connections")
    .select(
      "id, name, url, state, oauth_tokens, available_tools, updated_at, last_error",
    )
    .eq("tenant_id", tenantId)
    .eq("state", "ready");
  // Include tenant-wide (agent_id null) + this agent's
  if (agentId) {
    q = q.or(`agent_id.eq.${agentId},agent_id.is.null`);
  } else {
    q = q.is("agent_id", null);
  }
  const { data, error } = await q;
  if (error || !data?.length) {
    return empty;
  }

  const toolDefs: McpLoaded["toolDefs"] = [];
  const executors = new Map<string, (args: any) => Promise<any>>();

  // Access control: skip integrations turned OFF for this agent.
  const connections = (data as Array<McpConnRow>).filter(
    (conn) => !disabledSet.has(conn.name),
  );
  // Every connection's tool list at once, not one round trip after another.
  const toolLists = await Promise.all(
    connections.map((conn) => toolsForConnection(supabase, tenantId, conn)),
  );

  for (const [index, conn] of connections.entries()) {
    const { tools, live, failed } = toolLists[index];
    const bearer = conn.oauth_tokens?.bearer as string | undefined;
    const connSlug = sanitizeToolName(conn.name || conn.id.slice(0, 6));

    // A live answer refreshes the stored list and its timestamp, changed or not; a failed one
    // records the failure, which holds off the next listing for the freshness window.
    if (live || failed) {
      try {
        await supabase
          .from("agent_mcp_connections")
          .update({
            ...(live ? { available_tools: tools } : {}),
            last_error: live ? null : failed,
            updated_at: new Date().toISOString(),
          })
          .eq("id", conn.id)
          .eq("tenant_id", tenantId);
      } catch (e) {
        console.warn(
          "[mcp-tools] cache refresh failed:",
          (e as any)?.message ?? e,
        );
      }
    }

    for (const t of tools) {
      if (!t?.name) {
        continue;
      }
      const prefixed = sanitizeToolName(`mcp_${connSlug}__${t.name}`);
      if (executors.has(prefixed)) {
        continue;
      }
      toolDefs.push({
        name: prefixed,
        description: `[MCP:${conn.name}] ${t.description || t.name}`.slice(
          0,
          1000,
        ),
        parameters: t.inputSchema ||
          t.input_schema || { type: "object", properties: {} },
      });
      const remoteName = t.name as string;
      executors.set(prefixed, async (args: any) => {
        try {
          const { resp } = await callMcpWithResync(
            supabase,
            conn,
            tenantId,
            "tools/call",
            {
              name: remoteName,
              arguments: args ?? {},
            },
          );
          if (resp?.error) {
            throw new Error(
              `MCP ${conn.name}/${remoteName}: ${resp.error.message || JSON.stringify(resp.error)}`,
            );
          }
          const content = resp?.result?.content;
          // Flatten common content shapes to plain text/json for the model.
          if (Array.isArray(content)) {
            const parts = content
              .map((c: any) => c?.text ?? c?.data ?? c)
              .filter(Boolean);
            return parts.length === 1 ? parts[0] : parts;
          }
          return resp?.result ?? resp;
        } catch (e) {
          if (isMcpTimeoutError(e) && isCodingAgentDispatchTool(remoteName)) {
            console.warn(
              `[mcp-tools] ${conn.name}/${remoteName} timed out — returning soft delivery_unconfirmed (agent may still be running)`,
            );
            return codingAgentDispatchTimeoutResult(conn.name, remoteName);
          }
          throw e;
        }
      });
    }
  }

  return { toolDefs, executors, connectionsCount: data.length };
}
