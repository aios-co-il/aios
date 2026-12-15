import { supabase } from "@/integrations/supabase/client";
import type { GscSite } from "./gscTypes";

/** Inputs for saving this client's property on the integration row. */
export interface SaveGscClientSiteInput {
  integrationId: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- integration settings JSON is untyped
  settings: any;
  clientSites: Record<string, string>;
  clientId: string;
  siteUrl: string;
  availableSites: Array<GscSite>;
}

/**
 * Saves the per-client property mapping on the integration row and drops
 * the legacy global site_url/siteUrl that leaked picks across clients.
 * RLS may block a row shared by another user; that is swallowed, since the
 * report-level save (onSiteSelected) is the source of truth.
 */
export async function saveGscClientSite({
  integrationId,
  settings,
  clientSites,
  clientId,
  siteUrl,
  availableSites,
}: SaveGscClientSiteInput): Promise<{ siteUrl: string; dbUpdated: boolean }> {
  const updatedClientSites = { ...clientSites, [clientId]: siteUrl };
  const cleanSettings = { ...(settings || {}) };
  delete cleanSettings.site_url;
  delete cleanSettings.siteUrl;
  try {
    const { error } = await supabase
      .from("tenant_integrations")
      .update({
        settings: {
          ...cleanSettings,
          client_sites: updatedClientSites,
          available_sites: availableSites,
        },
      })
      .eq("id", integrationId);
    if (error) {
      throw error;
    }
    return { siteUrl, dbUpdated: true };
  } catch (err) {
    console.warn(
      "[GSC] tenant_integrations update blocked (likely shared integration RLS):",
      err,
    );
    return { siteUrl, dbUpdated: false };
  }
}
