import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { FacebookPage } from "./types";

/** Fetches the pages the token reaches; an expired token is an answer, not an error. */
async function fetchPages(tenantId: string, token: string | null | undefined) {
  if (!token) {
    return { pages: [], pageTokens: {}, tokenExpired: false };
  }
  const { data, error } = await supabase.functions.invoke(
    "get-facebook-forms",
    { body: { tenant_id: tenantId, access_token: token } },
  );
  // Check for token expiration error
  if (error || data?.error) {
    const errorDetails = data?.details || {};
    const errorMessage = data?.error || error?.message || "";
    // Check if it's a token expiration error (code 190, subcode 463)
    if (
      errorDetails.code === 190 ||
      errorMessage.includes("Session has expired") ||
      errorMessage.includes("access token")
    ) {
      return { pages: [], pageTokens: {}, tokenExpired: true };
    }
    throw new Error(errorMessage || "Failed to fetch pages");
  }
  const tokens: Record<string, string> = {};
  if (data?.pages) {
    data.pages.forEach((page: FacebookPage) => {
      if (page.access_token) {
        tokens[page.id] = page.access_token;
      }
    });
  }
  return { pages: data?.pages || [], pageTokens: tokens, tokenExpired: false };
}

/**
 * The access token to use (the integration's own, or the shared source
 * integration's) and the Facebook pages it reaches.
 */
export function useFacebookPages(
  tenantId: string,
  accessToken: string | null,
  sharedFromIntegrationId?: string | null,
) {
  // Fetch source integration token if this is a shared connection
  const { data: sourceToken } = useQuery({
    queryKey: ["source-integration-token", sharedFromIntegrationId],
    queryFn: async () => {
      if (!sharedFromIntegrationId) {
        return null;
      }
      const { data, error } = await supabase
        .from("tenant_integrations")
        .select("api_key")
        .eq("id", sharedFromIntegrationId)
        .eq("is_active", true)
        .maybeSingle();
      if (error) {
        throw error;
      }
      return data?.api_key || null;
    },
    enabled: !!sharedFromIntegrationId && !accessToken,
  });
  const effectiveAccessToken = accessToken || sourceToken;

  const pagesQuery = useQuery({
    queryKey: ["facebook-pages", tenantId, effectiveAccessToken],
    queryFn: () => fetchPages(tenantId, effectiveAccessToken),
    enabled: !!effectiveAccessToken,
    staleTime: 0,
    retry: false, // Don't retry on expired token errors
  });

  return { effectiveAccessToken, pagesQuery };
}

/** The pages query's answer, if any. */
export type PagesData = Awaited<ReturnType<typeof fetchPages>> | undefined;
