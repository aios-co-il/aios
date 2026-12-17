import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { shopifyIntegrationCard } from "@/pages/Integrations/shopifyIntegrationCard";

export function useStoreIntegrationCards(tenantId: string | null | undefined) {
  const { data } = useQuery({
    queryKey: ["store-sites-integration", tenantId],
    queryFn: async () => {
      if (!tenantId) {
        return { wordpressSite: null, shopifyStore: null };
      }
      const [wordpress, shopify] = await Promise.all([
        supabase
          .from("social_media_wordpress_sites" as any)
          .select("id, woocommerce_enabled")
          .eq("tenant_id", tenantId)
          .eq("is_active", true)
          .limit(1)
          .maybeSingle(),
        supabase
          .from("shopify_stores" as any)
          .select("id")
          .eq("tenant_id", tenantId)
          .eq("is_active", true)
          .limit(1)
          .maybeSingle(),
      ]);
      return { wordpressSite: wordpress.data, shopifyStore: shopify.data };
    },
    enabled: !!tenantId,
  });

  return {
    wordpressSite: data?.wordpressSite ?? null,
    shopifyCard: shopifyIntegrationCard(data?.shopifyStore),
  };
}
