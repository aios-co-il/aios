import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** A tenant the user can share an automation with. */
export interface ShareTenant {
  id: string;
  name?: string | null;
  slug?: string | null;
}

/**
 * The user's other tenants (never the current one), narrowed by a search on
 * name or slug.
 */
export function filterShareTargets(
  userTenants: Array<ShareTenant> | undefined,
  sourceTenantId: string | null | undefined,
  search: string,
): Array<ShareTenant> {
  const list = (userTenants || []).filter((t) => t.id !== sourceTenantId);
  if (!search.trim()) {
    return list;
  }
  const q = search.trim().toLowerCase();
  return list.filter(
    (t) =>
      (t.name || "").toLowerCase().includes(q) ||
      (t.slug || "").toLowerCase().includes(q),
  );
}

/** The tenants this automation is already shared with, read while open. */
export function useSharedTenantIds(
  automationId: string | undefined,
  open: boolean,
): Set<string> {
  const { data: existingClones } = useQuery({
    queryKey: ["automation-shares", automationId],
    queryFn: async () => {
      if (!automationId) {
        return [];
      }
      const { data, error } = await supabase
        .from("automation_shared_tenants")
        .select("tenant_id")
        .eq("automation_id", automationId);
      if (error) {
        throw error;
      }
      return data || [];
    },
    enabled: !!automationId && open,
  });
  return useMemo(
    () => new Set((existingClones || []).map((c) => c.tenant_id)),
    [existingClones],
  );
}
