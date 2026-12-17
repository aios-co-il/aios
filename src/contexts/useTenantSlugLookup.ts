import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const tenantBySlugQueryKey = "tenant-by-slug";

/** Resolve /t/:slug to a tenant row; keyed by session so anon misses are not cached for members. */
export function useTenantSlugLookup(
  tenantSlug: string | null,
  sessionLoading: boolean,
  userId: string | undefined,
) {
  const queryClient = useQueryClient();
  const slugLookupAuthKey = userId ?? "signed-out";
  const authReady = !sessionLoading;

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      queryClient.invalidateQueries({ queryKey: [tenantBySlugQueryKey] });
    });

    return () => subscription.unsubscribe();
  }, [queryClient]);

  const query = useQuery({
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
    enabled: !!tenantSlug && authReady,
    staleTime: 1000 * 60 * 5,
  });

  return {
    tenantFromSlug: query.data,
    isLoadingSlug: query.isLoading,
    isSlugLookupError: query.isError,
    slugLookupRetrying: query.isError && query.isFetching,
    refetchSlugLookup: query.refetch,
  };
}
