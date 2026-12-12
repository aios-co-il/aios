import type {
  AhrefsProject,
  GaPropertyOption,
  GscSiteOption,
  SeoIntegrationOption,
} from "./seoReportTypes";
import { domainsOverlap } from "./normalizeDomain";

/** The GSC sites saved on a connection's settings, or an empty list. */
export function gscSitesOf(
  integration: SeoIntegrationOption | undefined,
): Array<GscSiteOption> {
  const list = integration?.settings?.available_sites;
  return Array.isArray(list) ? list : [];
}

/** The GA properties saved on a connection's settings, or an empty list. */
export function gaPropertiesOf(
  integration: SeoIntegrationOption | undefined,
): Array<GaPropertyOption> {
  const s = integration?.settings || {};
  const list =
    s.available_properties || s.available_property_ids || s.properties;
  return Array.isArray(list) ? list : [];
}

/** The Ahrefs project whose domain matches the prefilled domain, if any. */
export function findAhrefsProject(
  projects: Array<AhrefsProject>,
  prefill: string,
): AhrefsProject | undefined {
  return projects.find((p) => p.domain && domainsOverlap(p.domain, prefill));
}

/** Strips a GSC site URL down to a comparable bare domain. */
function normalizeGscSite(site: string): string {
  return site
    .replace(/^sc-domain:/, "")
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/+$/, "")
    .toLowerCase();
}

/** The GSC site matching the typed domain, else the first site, else "". */
export function pickGscSite(
  sites: Array<GscSiteOption>,
  domainInput: string,
): string {
  const d = (domainInput || "").toLowerCase();
  const match = d
    ? sites.find((s) =>
        domainsOverlap(normalizeGscSite(String(s?.siteUrl || "")), d),
      )
    : null;
  return match?.siteUrl || sites[0]?.siteUrl || "";
}

/** The id of the first GA property, used as the default pick. */
export function firstGaPropertyId(properties: Array<GaPropertyOption>): string {
  const first = properties[0];
  const id =
    typeof first === "string"
      ? first
      : first?.propertyId || first?.id || first?.property_id || "";
  return String(id || "");
}

/** The value and label of a GA property in the picker. */
export function gaPropertyItem(p: GaPropertyOption): {
  id: string;
  name: string;
} {
  if (typeof p === "string") {
    return { id: String(p), name: p };
  }
  const id = String(p.propertyId || p.id || p.property_id || "");
  return { id, name: p.displayName || p.name || id };
}
