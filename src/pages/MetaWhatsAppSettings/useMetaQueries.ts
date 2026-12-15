import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { invokeMetaAuth } from "./metaAuth";
import type { Integration, MetaConfig } from "./types";

/** The Embedded Signup config (app, configuration, saved token) for the tenant. */
export function useMetaConfig(tenantId: string | null | undefined) {
  return useQuery({
    queryKey: ["meta-whatsapp-config", tenantId],
    enabled: Boolean(tenantId),
    retry: false,
    queryFn: async () =>
      (await invokeMetaAuth({
        action: "config",
        tenant_id: tenantId,
      })) as MetaConfig,
  });
}

/** The tenant's connected official WhatsApp lines, oldest first. */
export function useMetaLines(
  tenantId: string | null | undefined,
  userId: string | null | undefined,
) {
  return useQuery({
    queryKey: ["meta-whatsapp-integrations", tenantId, userId],
    enabled: Boolean(tenantId && userId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tenant_integrations")
        .select(
          "id,user_id,display_name,is_active,connection_visibility,settings",
        )
        .eq("tenant_id", tenantId ?? "")
        .eq("integration_type", "meta_whatsapp")
        .order("created_at");
      if (error) {
        throw error;
      }
      return (data ?? []) as unknown as Array<Integration>;
    },
  });
}
