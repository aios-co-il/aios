import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { MetaIntegrationRow } from "./types";

/** Active Meta WhatsApp connections of the tenant, plus ones shared with it. */
export function useMetaWhatsAppIntegrations(tenantId: string | undefined) {
  return useQuery({
    queryKey: ["meta-whatsapp-integrations-for-flow", tenantId],
    enabled: Boolean(tenantId),
    queryFn: async (): Promise<Array<MetaIntegrationRow>> => {
      if (!tenantId) {
        return [];
      }
      const [
        { data: own, error: ownError },
        { data: grants, error: grantsError },
      ] = await Promise.all([
        supabase
          .from("tenant_integrations")
          .select("id, tenant_id, display_name, settings, is_active")
          .eq("tenant_id", tenantId)
          .eq("integration_type", "meta_whatsapp")
          .eq("is_active", true),
        supabase
          .from("integration_tenant_access")
          .select("integration_id")
          .eq("accessing_tenant_id", tenantId),
      ]);
      if (ownError) {
        throw ownError;
      }
      if (grantsError) {
        throw grantsError;
      }

      const sharedIds = (grants || []).map((grant) => grant.integration_id);
      if (sharedIds.length === 0) {
        return own ?? [];
      }
      const { data: shared, error: sharedError } = await supabase
        .from("tenant_integrations")
        .select("id, tenant_id, display_name, settings, is_active")
        .in("id", sharedIds)
        .eq("integration_type", "meta_whatsapp")
        .eq("is_active", true);
      if (sharedError) {
        throw sharedError;
      }
      return [...(own ?? []), ...(shared ?? [])];
    },
  });
}
