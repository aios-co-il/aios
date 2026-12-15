import type { ShareDb } from "../http.ts";
import { seoDomainsMatch } from "../../_shared/seo/domain.ts";

/** A site in a GSC integration's settings. */
type GscSite = { siteUrl?: string; permissionLevel?: string };

/** The parts of a GSC integration's settings the lookup reads. */
type GscIntegrationSettings = {
  client_sites?: Record<string, string>;
  available_sites?: unknown;
};

/** Mirror of resolve-seo-gsc-integration — no auth required (service-role only). */
export async function resolveGscSiteForClient(
  supabase: ShareDb,
  tenantIdList: Array<string>,
  clientId: string,
  expectedSiteUrl?: string | null,
): Promise<string | null> {
  const { data: integrations } = await supabase
    .from("tenant_integrations")
    .select("id, settings")
    .in("tenant_id", tenantIdList)
    .eq("integration_type", "google_search_console")
    .eq("is_active", true);

  type Candidate = { siteUrl: string; rank: number };
  const candidates: Array<Candidate> = [];

  for (const i of integrations || []) {
    const s: GscIntegrationSettings = i.settings || {};
    const clientSites = s.client_sites || {};
    const availableSites: Array<GscSite> = Array.isArray(s.available_sites)
      ? s.available_sites
      : [];
    const mappedForClient: string | null = clientSites[clientId] || null;

    if (mappedForClient && isMappingUsable(availableSites, mappedForClient)) {
      if (
        !expectedSiteUrl ||
        seoDomainsMatch(mappedForClient, expectedSiteUrl)
      ) {
        candidates.push({ siteUrl: mappedForClient, rank: 1 });
        continue;
      }
    }

    if (expectedSiteUrl) {
      const siteMatch = availableSites.find(
        (x) =>
          x?.permissionLevel !== "siteUnverifiedUser" &&
          seoDomainsMatch(x?.siteUrl, expectedSiteUrl),
      );
      if (siteMatch?.siteUrl) {
        candidates.push({ siteUrl: siteMatch.siteUrl, rank: 2 });
        continue;
      }
    }

    if (mappedForClient && isMappingUsable(availableSites, mappedForClient)) {
      candidates.push({ siteUrl: mappedForClient, rank: 3 });
    }
  }

  candidates.sort((a, b) => a.rank - b.rank);
  return candidates[0]?.siteUrl || null;
}

/** Whether a mapped site is usable: unknown to the integration, or verified there. */
function isMappingUsable(
  availableSites: Array<GscSite>,
  siteUrl: string | null,
): boolean {
  if (!siteUrl) {
    return false;
  }
  const meta = availableSites.find((x) => x?.siteUrl === siteUrl);
  return !meta || meta.permissionLevel !== "siteUnverifiedUser";
}
