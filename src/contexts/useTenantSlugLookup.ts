import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const tenantBySlugQueryKey = "tenant-by-slug";

/** Resolve /t/:slug to a tenant row; keyed by session so anon misses are not cached for members. */
export function useTenantSlugLookup(
  tenantSlug: string | null,
  slugLookupAuthKey: string,
) {
  const queryClient = useQueryClient();

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      queryClient.invalidateQueries({ queryKey: [tenantBySlugQueryKey] });
    });

    return () => subscription.unsubscribe();
  }, [queryClient]);

  return useQuery({
    queryKey: [tenantBySlugQueryKey, tenantSlug, slugLookupAuthKey],
    queryFn: async () => {
      if (!tenantSlug) {
        return null;
      }

      const { data, error } = await supabase
        .from("tenants")
        .select("id, name, slug")
        .eq("slug", tenantSlug)
        .maybeSingle();

      if (error) {
        console.error("Error fetching tenant by slug:", error);
        throw error;
      }

      return data;
    },
    enabled: !!tenantSlug,
    staleTime: 1000 * 60 * 5,
  });
}
