import type { DbClient } from "../_shared/supabase-clients.ts";
import type { Json } from "../_shared/database.types.ts";
import type { RunRow, RuntimeTool } from "./rows.ts";
import { runtimePayloadSchema } from "../_shared/agent-runtime/payload.ts";
import { storedBearer } from "./stored-fields.ts";

/** Dispatch a registered tool through edge, MCP or internal execution. */
export async function executeTool(
  supabase: DbClient,
  tool: RuntimeTool,
  input: Json,
  run: RunRow,
): Promise<Json> {
  if (tool.handler_kind === "edge" && tool.handler_ref) {
    const { data, error } = await supabase.functions.invoke(tool.handler_ref, {
      body: {
        ...Object(input),
        _run_id: run.id,
        _tenant_id: run.tenant_id,
        _agent_id: run.agent_id,
      },
    });
    if (error) {
      throw error;
    }
    return data ?? { ok: true };
  }
  if (tool.handler_kind === "mcp" && tool.handler_ref) {
    const [connId, toolName] = tool.handler_ref.split("::");
    const { data: conn } = await supabase
      .from("agent_mcp_connections")
      .select("*")
      .eq("id", connId)
      .single();
    if (!conn) {
      return { ok: false, error: "mcp connection missing" };
    }
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    };
    const bearer = storedBearer(conn.oauth_tokens);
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
      let parsed: Json;
      if (ct.includes("text/event-stream")) {
        const m = text.match(/data:\s*(\{[^\n]+\})/);
        parsed = m
          ? runtimePayloadSchema.parse(JSON.parse(m[1]))
          : { result: text };
      } else {
        parsed = runtimePayloadSchema.parse(JSON.parse(text));
      }
      if (parsed === null) {
        throw new TypeError("Null MCP response");
      }
      const envelope =
        typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
      return envelope.result ?? parsed;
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
