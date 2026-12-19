import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { FacebookPage } from "./types";

/**
 * How get-facebook-forms gets the Facebook token: the integration's own token
 * as the screen already holds it, or, for a connection shared from another
 * organization, the integration id, so the server reads the source's token
 * and it never reaches the browser.
 */
export type FacebookCredential =
  { access_token: string } | { integration_id: string };

/**
 * Stands in for a page token the server holds (integration_id calls): the
 * page has one, and get-facebook-forms looks it up itself.
 */
export const SERVER_PAGE_TOKEN = "server-held";

/** The page's token to send: a real one, or none when the server holds it. */
export function pageTokenToSend(token: string | null | undefined) {
  return token === SERVER_PAGE_TOKEN ? null : token || null;
}

/** The query-key part that tells credentials apart. */
export function credentialKey(credential: FacebookCredential | null) {
  if (!credential) {
    return null;
  }
  return "access_token" in credential
    ? credential.access_token
    : `integration:${credential.integration_id}`;
}

/** Fetches the pages the token reaches; an expired token is an answer, not an error. */
async function fetchPages(
  tenantId: string,
  credential: FacebookCredential | null,
) {
  if (!credential) {
    return { pages: [], pageTokens: {}, tokenExpired: false, noToken: false };
  }
  const { data, error } = await supabase.functions.invoke(
    "get-facebook-forms",
    { body: { tenant_id: tenantId, ...credential } },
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
      return { pages: [], pageTokens: {}, tokenExpired: true, noToken: false };
    }
    throw new Error(errorMessage || "Failed to fetch pages");
  }
  const tokens: Record<string, string> = {};
  if (data?.pages) {
    data.pages.forEach((page: FacebookPage) => {
      if (page.access_token) {
        tokens[page.id] = page.access_token;
      } else if (page.has_token) {
        tokens[page.id] = SERVER_PAGE_TOKEN;
      }
    });
  }
  return {
    pages: data?.pages || [],
    pageTokens: tokens,
    tokenExpired: false,
    noToken: data?.no_token === true,
  };
}

/**
 * The credential to call get-facebook-forms with (the integration's own
 * token, or the shared integration's id) and the Facebook pages it reaches.
 */
export function useFacebookPages(
  tenantId: string,
  accessToken: string | null,
  sharedFromIntegrationId?: string | null,
  integrationId?: string | null,
) {
  let credential: FacebookCredential | null = null;
  if (integrationId) {
    credential = { integration_id: integrationId };
  } else if (accessToken) {
    credential = { access_token: accessToken };
  } else if (sharedFromIntegrationId) {
    credential = null;
  }

  const pagesQuery = useQuery({
    queryKey: ["facebook-pages", tenantId, credentialKey(credential)],
    queryFn: () => fetchPages(tenantId, credential),
    enabled: !!credential,
    staleTime: 0,
    retry: false, // Don't retry on expired token errors
  });

  return { credential, pagesQuery };
}

/** The pages query's answer, if any. */
export type PagesData = Awaited<ReturnType<typeof fetchPages>> | undefined;
