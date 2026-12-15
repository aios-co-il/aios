import { useMemo } from "react";
import { useUserIntegrations } from "@/hooks/useUserIntegrations";
import { hasIntegrationId } from "@/lib/integrationIdentity";

/**
 * GSC and GA connections the viewer can use across every accessible tenant
 * (shared agency). RLS still decides what is visible.
 */
export function useSeoIntegrations(tenantIds: Array<string>) {
  const { data: gscIntegrationRows } = useUserIntegrations(
    tenantIds,
    "google_search_console",
  );
  const gscIntegrations = useMemo(
    () => gscIntegrationRows?.filter(hasIntegrationId),
    [gscIntegrationRows],
  );
  const { data: gaIntegrations } = useUserIntegrations(
    tenantIds,
    "google_analytics",
  );
  return { gscIntegrations, gaIntegrations };
}
