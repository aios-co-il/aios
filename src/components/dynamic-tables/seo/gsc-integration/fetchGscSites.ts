import { supabase } from "@/integrations/supabase/client";
import type { GscSite } from "./gscTypes";

/** Live property list of a GSC connection, or a needs-reconnect marker. */
export interface GscSitesResult {
  sites: Array<GscSite>;
  needsReconnect: boolean;
  ownerEmail: string | null;
}

/**
 * Lists the connection's Search Console properties. A failed call is
 * treated as needs-reconnect so the UI can fall back to cached sites.
 */
export async function fetchGscSites(
  integrationId: string | undefined,
  clientId: string,
  cachedEmail: string | undefined,
): Promise<GscSitesResult> {
  if (!integrationId) {
    return { sites: [], needsReconnect: false, ownerEmail: null };
  }
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) {
    throw new Error("Not authenticated");
  }
  const response = await supabase.functions.invoke(
    "google-search-console-auth?action=get_sites",
    {
      body: { integrationId, clientId },
      headers: { Authorization: `Bearer ${session.access_token}` },
    },
  );
  if (response.error) {
    return {
      sites: [],
      needsReconnect: true,
      ownerEmail: cachedEmail || null,
    };
  }
  const data = response.data || {};
  return {
    sites: Array.isArray(data.sites) ? (data.sites as Array<GscSite>) : [],
    needsReconnect: !!data.needs_reconnect,
    ownerEmail: data.owner_email || cachedEmail || null,
  };
}
