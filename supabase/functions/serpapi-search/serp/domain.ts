const SCHEME_AND_WWW = /^(https?:\/\/)?(www\.)?/;

/** A project or request domain without scheme and "www.", lower-cased. */
export function normalizeDomain(domain: string): string {
  return domain.replace(SCHEME_AND_WWW, "").toLowerCase();
}

/** The host of a SerpAPI result link, lower-cased (undefined without one). */
export function linkHost(link: string | undefined): string | undefined {
  return link?.replace(SCHEME_AND_WWW, "").toLowerCase().split("/")[0];
}

/** The host of a SerpAPI result link as written (no lower-casing). */
export function linkDomain(link: string | undefined): string | undefined {
  return link?.replace(SCHEME_AND_WWW, "").split("/")[0];
}
