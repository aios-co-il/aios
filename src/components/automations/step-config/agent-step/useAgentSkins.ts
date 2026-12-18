import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { AgentSkinRow } from "./types";

/** Keeps one skin per slug, the tenant's override over the global one, sorted by name. */
function dedupeSkins(rows: Array<AgentSkinRow>) {
  const bySlug = new Map<string, AgentSkinRow>();
  for (const row of rows) {
    if (!row.slug) {
      continue;
    }
    const existing = bySlug.get(row.slug);
    if (!existing || row.scope === "tenant") {
      bySlug.set(row.slug, row);
    }
  }
  return Array.from(bySlug.values()).sort((a, b) =>
    a.name.localeCompare(b.name, "he"),
  );
}

/** Skin catalog (ai_skills): global skins plus this tenant's overrides; empty on error. */
export function useAgentSkins(tenantId: string | undefined) {
  return useQuery({
    queryKey: ["ai-skins", tenantId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_skills")
        .select("slug,name,scope")
        .eq("is_active", true)
        .or(
          tenantId
            ? `scope.eq.global,and(scope.eq.tenant,tenant_id.eq.${tenantId})`
            : "scope.eq.global",
        );
      if (error) {
        return [];
      }
      return dedupeSkins((data as unknown as Array<AgentSkinRow>) || []);
    },
    enabled: true,
  });
}
