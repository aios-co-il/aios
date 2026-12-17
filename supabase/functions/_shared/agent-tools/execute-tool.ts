import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { assertAgentToolEdgeInvokeAllowed } from "./invoke-allowlist.ts";
import type { AgentToolRow } from "./read-agent-tool.ts";

type Json = Record<string, unknown>;

export type AgentToolRunContext = {
  id: string;
  tenant_id: string;
  agent_id: string;
};

export type AgentToolApprovalContext = {
  approval_id: string;
  approved_by: string;
};

type ExecuteAgentToolDeps = {
  fetchImpl?: typeof fetch;
};

/** Invoke edge, MCP or stub internal handlers for one registered tool. */
export async function executeAgentTool(
  supabase: SupabaseClient,
  tool: AgentToolRow,
  input: Json,
  run: AgentToolRunContext,
  approval?: AgentToolApprovalContext,
  deps: ExecuteAgentToolDeps = {},
): Promise<Json> {
  const fetchImpl = deps.fetchImpl ?? globalThis.fetch.bind(globalThis);
  if (tool.handler_kind === "edge" && tool.handler_ref) {
    if (!assertAgentToolEdgeInvokeAllowed(tool.handler_ref)) {
      return { ok: false, error: "edge_function_not_allowed" };
    }
    const { data, error } = await supabase.functions.invoke(tool.handler_ref, {
      body: {
        ...input,
        ...(approval
          ? {
              _approval_id: approval.approval_id,
              _approved_by: approval.approved_by,
            }
          : {}),
        _run_id: run.id,
        _tenant_id: run.tenant_id,
        _agent_id: run.agent_id,
      },
    });
    if (error) {
      throw error;
    }
    return (data as Json) ?? { ok: true };
  }

  if (tool.handler_kind === "mcp" && tool.handler_ref) {
    const [connId, toolName] = tool.handler_ref.split("::");
    if (!connId || !toolName) {
      return { ok: false, error: "mcp handler_ref invalid" };
    }
    const { data: conn } = await supabase
      .from("agent_mcp_connections")
      .select("*")
      .eq("id", connId)
      .eq("tenant_id", run.tenant_id)
      .single();
    if (!conn) {
      console.warn("[agent-tools] rejected MCP connection outside run tenant", {
        connectionId: connId,
        tenantId: run.tenant_id,
      });
      return { ok: false, error: "mcp connection missing" };
    }
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    };
    const bearer = readMcpBearer(conn.oauth_tokens);
    if (bearer) {
      headers.Authorization = `Bearer ${bearer}`;
    }
    const resp = await fetchImpl(conn.url, {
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
      let parsed: Record<string, unknown>;
      if (ct.includes("text/event-stream")) {
        const m = text.match(/data:\s*(\{[^\n]+\})/);
        parsed = m ? JSON.parse(m[1]) : { result: text };
      } else {
        parsed = JSON.parse(text);
      }
      return (parsed.result as Json) ?? parsed;
    } catch {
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

function readMcpBearer(oauthTokens: unknown): string | null {
  if (!oauthTokens || typeof oauthTokens !== "object") {
    return null;
  }
  const bearer = (oauthTokens as { bearer?: unknown }).bearer;
  return typeof bearer === "string" && bearer.length > 0 ? bearer : null;
}
