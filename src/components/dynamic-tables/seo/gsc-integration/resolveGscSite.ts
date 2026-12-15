import { normalizeSeoDomain, seoDomainsMatch } from "@/lib/seoDomain";
import type { GscSite } from "./gscTypes";

/** True when the site is one we may read (siteUnverifiedUser gets 403). */
export function isAccessibleSite(site: GscSite): boolean {
  return site.permissionLevel !== "siteUnverifiedUser";
}

/** Whether a stored or saved property URL may be used for this connection. */
export function isUsableGscSite(
  siteUrl: string | undefined,
  availableSites: Array<GscSite>,
  isFallback: boolean,
): boolean {
  if (!siteUrl) {
    return false;
  }
  const meta = availableSites.find((s) => s.siteUrl === siteUrl);
  if (meta) {
    return isAccessibleSite(meta);
  }
  // Once a selected account has returned its property list, a property absent
  // from that list belongs to another account and must not be reused.
  if (!isFallback && availableSites.length > 0) {
    return false;
  }
  // Before sites load (and for server-resolved fallback), avoid UI flicker.
  return true;
}

/** Inputs for choosing the property the card reads. */
export interface ResolveGscSiteInput {
  selectedSite: string;
  initialSiteUrl?: string;
  storedClientSite?: string;
  availableSites: Array<GscSite>;
  usableSites: Array<GscSite>;
  isFallback: boolean;
  domain?: string;
}

/**
 * Property to read. Order: explicit user pick > report-level saved URL >
 * this client's integration mapping > a property matching the report
 * domain > the only usable property. Never a global setting, so one
 * client's pick cannot leak to another.
 */
export function resolveGscSite({
  selectedSite,
  initialSiteUrl,
  storedClientSite,
  availableSites,
  usableSites,
  isFallback,
  domain,
}: ResolveGscSiteInput) {
  const storedClientSiteIsUsable = isUsableGscSite(
    storedClientSite,
    availableSites,
    isFallback,
  );
  const persistedSiteUrl =
    selectedSite ||
    (isUsableGscSite(initialSiteUrl, availableSites, isFallback)
      ? initialSiteUrl
      : "") ||
    (storedClientSiteIsUsable ? storedClientSite : "") ||
    "";
  const normalizedDomain = normalizeSeoDomain(domain);
  const matchedSite = normalizedDomain
    ? usableSites.find((site) =>
        seoDomainsMatch(site.siteUrl, normalizedDomain),
      )
    : null;
  const fallbackSiteUrl =
    matchedSite?.siteUrl ||
    (usableSites.length === 1 ? usableSites[0].siteUrl : "");
  return {
    storedClientSiteIsUsable,
    matchedSite,
    effectiveSiteUrl: (persistedSiteUrl || fallbackSiteUrl) as string,
  };
}
