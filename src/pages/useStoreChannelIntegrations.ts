import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** WordPress/Woo and Shopify connection flags for the integrations hub. */
export function useStoreChannelIntegrations(
  tenantId: string | null | undefined,
) {
  return useQuery({
    queryKey: ["store-channel-integrations", tenantId],
    queryFn: async () => {
      if (!tenantId) {
        return { wordpressSite: null, shopifyConnected: false };
      }
      const [wordpressRes, shopifyRes] = await Promise.all([
        supabase
          .from("social_media_wordpress_sites" as any)
          .select("id, woocommerce_enabled")
          .eq("tenant_id", tenantId)
          .eq("is_active", true)
          .limit(1)
          .maybeSingle() as any,
        supabase
          .from("shopify_stores" as any)
          .select("id")
          .eq("tenant_id", tenantId)
          .eq("is_active", true)
          .limit(1)
          .maybeSingle(),
      ]);
      return {
        wordpressSite: wordpressRes.data ?? null,
        shopifyConnected: !!shopifyRes.data,
      };
    },
    enabled: !!tenantId,
  });
}
