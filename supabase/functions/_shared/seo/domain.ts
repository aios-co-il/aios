/** SEO domain normalizing for every edge function; mirror of src/lib/seoDomain.ts */
export function normalizeSeoDomain(value?: string | null): string {
  let v = String(value || "")
    .trim()
    .toLowerCase();
  if (!v) {
    return "";
  }
  v = v.replace(/^sc-domain:/, "");
  v = v.replace(/^[a-z][a-z0-9+.-]*:\/\//, "");
  v = v.split("/")[0].split("?")[0].split("#")[0];
  v = v.replace(/:\d+$/, "");
  v = v.replace(/^www\./, "");
  return v;
}

/** Whether two hosts are the same site or one is a subdomain of the other. */
export function seoDomainsMatch(a?: string | null, b?: string | null): boolean {
  const na = normalizeSeoDomain(a);
  const nb = normalizeSeoDomain(b);
  if (!na || !nb) {
    return false;
  }
  return na === nb || na.endsWith(`.${nb}`) || nb.endsWith(`.${na}`);
}

/** Mirror of filterSeoReportsByDomain — client-side only, with fallback. */
export function filterSeoReportsByDomain<T extends { domain?: string | null }>(
  reports: Array<T>,
  expectedDomain?: string | null,
): Array<T> {
  const expected = normalizeSeoDomain(expectedDomain);
  if (!expected) {
    return reports || [];
  }
  const matching = (reports || []).filter((r) =>
    seoDomainsMatch(r.domain, expected),
  );
  return matching.length > 0 ? matching : reports || [];
}
