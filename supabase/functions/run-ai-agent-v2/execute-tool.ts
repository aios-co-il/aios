import { toolResultForStorage } from "../_shared/agent-runs/tool-result.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import type { Tables } from "../_shared/database.types.ts";
import type { RuntimeTool, RunRow } from "./rows.ts";
import { readMcpOAuth, readMcpResult } from "./tool-contracts.ts";

/** Dispatch a registered tool through edge, MCP or internal execution. */
export async function executeTool(
  supabase: DbClient,
  tool: RuntimeTool,
  input: unknown,
  run: RunRow,
  loadConnection: (
    connectionId: string,
  ) => Promise<Tables<"agent_mcp_connections"> | null>,
) {
  if (tool.handler_kind === "edge" && tool.handler_ref) {
    const { data, error } = await supabase.functions.invoke<
      Parameters<typeof toolResultForStorage>[0]
    >(tool.handler_ref, {
      body: {
        ...(input && typeof input === "object" && !Array.isArray(input)
          ? input
          : {}),
        _run_id: run.id,
        _tenant_id: run.tenant_id,
        _agent_id: run.agent_id,
      },
    });
    if (error) {
      throw error;
    }
    return toolResultForStorage(data) ?? { ok: true };
  }
  if (tool.handler_kind === "mcp" && tool.handler_ref) {
    const [connId, toolName] = tool.handler_ref.split("::");
    const conn = await loadConnection(connId);
    if (!conn) {
      return { ok: false, error: "mcp connection missing" };
    }
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    };
    const bearer = readMcpOAuth(conn.oauth_tokens).bearer;

    if (bearer) {
      headers["Authorization"] = `Bearer ${bearer}`;
    }
    const resp = await fetch(conn.url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: Date.now(),
        method: "tools/call",
        params: { name: toolName, arguments: input },
      }),
    });
    const text = await resp.text();
    if (!resp.ok) {
      return { ok: false, error: `MCP ${resp.status}: ${text.slice(0, 300)}` };
    }
    try {
      const ct = resp.headers.get("content-type") ?? "";
      let parsed: Tables<"agent_action_log">["observation"];

      if (ct.includes("text/event-stream")) {
        const m = text.match(/data:\s*(\{[^\n]+\})/);
        parsed = m ? JSON.parse(m[1]) : { result: text };
      } else {
        parsed = JSON.parse(text);
      }

      return readMcpResult(parsed);
    } catch {
      console.warn("[run-ai-agent-v2] using raw unreadable MCP response");
      return { ok: true, raw: text.slice(0, 500) };
    }
  }
  if (tool.handler_kind === "internal") {
    return {
      ok: true,
      note: `internal tool ${tool.name} — no executor configured`,
    };
  }
  return { ok: false, error: `Unsupported handler_kind: ${tool.handler_kind}` };
}
