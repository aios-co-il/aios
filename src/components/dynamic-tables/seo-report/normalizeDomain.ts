/** Normalizes a website URL to a bare domain: no protocol, no www, no path. */
export function normalizeDomain(url?: string | null): string {
  if (!url) {
    return "";
  }
  return url
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .split("/")[0]
    .toLowerCase()
    .trim();
}

/** True when a candidate domain equals, contains or is contained in the target. */
export function domainsOverlap(candidate: string, target: string): boolean {
  const lower = candidate.toLowerCase();
  return lower === target || lower.includes(target) || target.includes(lower);
}

/** Picks the domain matching the client's website, else the first one. */
export function pickPreferredDomain(
  availableDomains: Array<string>,
  preferredDomain: string,
): string {
  const preferred = preferredDomain
    ? availableDomains.find((d) => domainsOverlap(d, preferredDomain))
    : null;
  return preferred || availableDomains[0];
}
