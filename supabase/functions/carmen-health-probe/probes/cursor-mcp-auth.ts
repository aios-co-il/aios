import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { probeMcp, resyncInternalMcpBearer } from "../../_shared/mcp-bearer.ts";
import type { CheckRow } from "../check-row.ts";
import { CARMEN_TENANT } from "../config.ts";

/** 2b. Carmen → Cursor MCP bearer (stored row must match edge secret). */
export async function probeCursorMcpAuth(
  supabase: SupabaseClient,
  rows: Array<CheckRow>,
): Promise<void> {
  const t0 = performance.now();
  let detail = "no Cursor MCP row";
  let status: CheckRow["status"] = "warn";
  try {
    const { data: rows } = await supabase
      .from("agent_mcp_connections")
      .select("id, name, url, tenant_id, oauth_tokens, state")
      .eq("tenant_id", CARMEN_TENANT)
      .eq("name", "Cursor")
      .limit(1);
    const row = rows?.[0];
    if (!row) {
      detail = "Cursor MCP connection missing";
      status = "down";
    } else {
      const bearer = row.oauth_tokens?.bearer as string | undefined;
      let probe = await probeMcp(row.url, bearer);
      if (probe.state !== "ready") {
        const resynced = await resyncInternalMcpBearer(supabase, row);
        if (resynced) {
          probe = {
            tools: resynced.tools,
            state: resynced.state,
            lastError: resynced.lastError,
          };
          detail =
            resynced.state === "ready"
              ? `auto-resynced bearer (${resynced.tools.length} tools)`
              : `auto-resync failed: ${resynced.lastError || "unknown"}`;
        } else {
          detail = probe.lastError || "probe failed";
        }
      } else {
        detail = `${probe.tools.length} tools`;
      }
      status = probe.state === "ready" ? "ok" : "down";
    }
  } catch (e) {
    detail = e instanceof Error ? e.message : String(e);
    status = "down";
  }
  rows.push({
    tenant_id: CARMEN_TENANT,
    service: "mcp_carmen_cursor_auth",
    status,
    latency_ms: Math.round(performance.now() - t0),
    detail,
  });
}
