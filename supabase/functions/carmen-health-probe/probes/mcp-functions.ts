import type { CheckRow } from "../check-row.ts";
import { timedFetch } from "../timed-fetch.ts";

/** 2. MCP edge functions — any HTTP answer below 500 proves the function is up. */
export async function probeMcpFunctions(
  supabaseUrl: string,
  rows: Array<CheckRow>,
): Promise<void> {
  for (const [service, fn] of [
    ["mcp_system_graph", "system-graph-mcp"],
    ["mcp_claude", "claude-mcp"],
    ["mcp_cursor", "cursor-mcp"],
  ] as const) {
    const res = await timedFetch(`${supabaseUrl}/functions/v1/${fn}`, {
      method: "GET",
    });
    rows.push({
      tenant_id: null,
      service,
      status: res.status === null ? "down" : res.status >= 500 ? "warn" : "ok",
      latency_ms: res.latency,
      detail:
        res.status === null
          ? (res.error ?? "no response")
          : `HTTP ${res.status}`,
    });
  }
}
