import { sbClient } from "./config.ts";

export async function getStickyAgentId(
  tenantId: string | null,
): Promise<string | null> {
  const forced = Deno.env.get("GROK_STICKY_AGENT_ID") || "";
  if (forced.startsWith("bc-")) {
    return forced;
  }
  if (!tenantId) {
    return null;
  }
  const sb = sbClient();
  if (!sb) {
    return null;
  }
  try {
    const { data } = await sb
      .from("grok_sticky_agents")
      .select("cursor_agent_id")
      .eq("tenant_id", tenantId)
      .maybeSingle();
    const id = String((data as any)?.cursor_agent_id || "");
    if (id.startsWith("bc-")) {
      return id;
    }
    const { data: last } = await sb
      .from("grok_dispatches")
      .select("cursor_agent_id")
      .eq("tenant_id", tenantId)
      .not("cursor_agent_id", "is", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const lastId = String((last as any)?.cursor_agent_id || "");
    return lastId.startsWith("bc-") ? lastId : null;
  } catch (e) {
    console.error(
      "[grok-mcp] getStickyAgentId failed:",
      (e as any)?.message ?? e,
    );
    return null;
  }
}

export async function saveStickyAgent(
  tenantId: string | null,
  agentId: string,
  sessionUrl: string,
): Promise<void> {
  if (!tenantId || !agentId.startsWith("bc-")) {
    return;
  }
  const sb = sbClient();
  if (!sb) {
    return;
  }
  try {
    await sb.from("grok_sticky_agents").upsert(
      {
        tenant_id: tenantId,
        cursor_agent_id: agentId,
        session_url: sessionUrl,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "tenant_id" },
    );
  } catch (e) {
    console.error(
      "[grok-mcp] saveStickyAgent failed:",
      (e as any)?.message ?? e,
    );
  }
}

export async function clearStickyAgent(tenantId: string | null): Promise<void> {
  if (!tenantId) {
    return;
  }
  const sb = sbClient();
  if (!sb) {
    return;
  }
  try {
    await sb.from("grok_sticky_agents").delete().eq("tenant_id", tenantId);
  } catch {
    /* ignore */
  }
}
