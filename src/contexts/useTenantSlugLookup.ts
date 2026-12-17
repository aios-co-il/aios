import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { tenantSlugLookupUserChanged } from "./tenantSlugAuthInvalidation";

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
  const lastUserIdRef = useRef<string | null>(userId ?? null);
  const [retryingSlugLookup, setRetryingSlugLookup] = useState(false);
  const retryAttemptRef = useRef(0);

  useEffect(() => {
    lastUserIdRef.current = userId ?? null;
  }, [userId]);

  useEffect(() => {
    retryAttemptRef.current += 1;
    setRetryingSlugLookup(false);
  }, [tenantSlug, slugLookupAuthKey]);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUserId = session?.user?.id ?? null;
      if (tenantSlugLookupUserChanged(lastUserIdRef.current, nextUserId)) {
        lastUserIdRef.current = nextUserId;
        queryClient.invalidateQueries({ queryKey: [tenantBySlugQueryKey] });
      }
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

  const { refetch } = query;

  const refetchSlugLookup = useCallback(async () => {
    const attemptId = (retryAttemptRef.current += 1);
    setRetryingSlugLookup(true);
    try {
      return await refetch();
    } finally {
      if (retryAttemptRef.current === attemptId) {
        setRetryingSlugLookup(false);
      }
    }
  }, [refetch]);

  return {
    tenantFromSlug: query.data,
    isLoadingSlug: query.isLoading,
    isSlugLookupError: query.isError,
    slugLookupRetrying: retryingSlugLookup,
    refetchSlugLookup,
  };
}
