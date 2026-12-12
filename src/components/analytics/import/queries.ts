import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** A tenant's site tracking config, as the import needs it. */
export interface TrackingConfig {
  id: string;
  client_id: string | null;
  website_domain: string | null;
}

/** The tenant's active clients, read while the dialog is open. */
export function useImportClients(tenantId: string | null, open: boolean) {
  return useQuery({
    queryKey: ["clients-import", tenantId, open],
    queryFn: async () => {
      if (!tenantId) {
        return [] as Array<{ id: string; name: string }>;
      }
      const { data } = await supabase
        .from("clients")
        .select("id, name")
        .match({ tenant_id: tenantId, is_active: true });
      return (data ?? []) as Array<{ id: string; name: string }>;
    },
    enabled: !!tenantId && open,
  });
}

/** The tenant's active tracking configs, read while the dialog is open. */
export function useImportTrackingConfigs(
  tenantId: string | null,
  open: boolean,
) {
  return useQuery({
    queryKey: ["tracking_configs_import", tenantId, open],
    queryFn: async () => {
      if (!tenantId) {
        return [] as Array<TrackingConfig>;
      }
      const { data } = await supabase
        .from("site_tracking_configs")
        .select("id, client_id, website_domain")
        .match({ tenant_id: tenantId, is_active: true });
      return (data ?? []) as Array<TrackingConfig>;
    },
    enabled: !!tenantId && open,
  });
}
