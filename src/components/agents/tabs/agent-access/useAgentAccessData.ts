import { skipToken, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Active skins (a tenant skin replaces the global one with its slug), by name. */
export function useAccessSkins(tenantId: string | null) {
  return useQuery({
    queryKey: ["agent-access-skins", tenantId],
    queryFn: async () => {
      const { data } = await supabase
        .from("ai_skills")
        .select("slug,name,scope,is_active")
        .eq("is_active", true)
        .or(
          tenantId
            ? `scope.eq.global,and(scope.eq.tenant,tenant_id.eq.${tenantId})`
            : "scope.eq.global",
        );
      const bySlug = new Map<
        string,
        NonNullable<typeof data>[number] & { slug: string }
      >();
      for (const r of data || []) {
        if (!r.slug) {
          continue;
        }
        const ex = bySlug.get(r.slug);
        if (!ex || r.scope === "tenant") {
          bySlug.set(r.slug, { ...r, slug: r.slug });
        }
      }
      return Array.from(bySlug.values()).sort((a, b) =>
        a.name.localeCompare(b.name, "he"),
      );
    },
    enabled: !!tenantId,
  });
}

/** The tenant's MCP connections for this agent and the tenant-wide ones. */
export function useAccessIntegrations(
  agentId: string,
  tenantId: string | null,
) {
  return useQuery({
    queryKey: ["agent-access-integrations", agentId, tenantId],
    queryFn: tenantId
      ? async () => {
          // Load both: connections scoped to this agent AND tenant-wide connections (agent_id = null)
          const { data } = await supabase
            .from("agent_mcp_connections")
            .select("id,name,state,agent_id")
            .eq("tenant_id", tenantId)
            .or(`agent_id.eq.${agentId},agent_id.is.null`);
          return data || [];
        }
      : skipToken,
    enabled: !!agentId,
  });
}
