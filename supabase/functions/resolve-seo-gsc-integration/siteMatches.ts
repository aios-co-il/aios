function normalizeSiteUrl(value?: string | null): string {
  return String(value || "")
    .replace(/^sc-domain:/, "")
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/+$/, "")
    .toLowerCase();
}

export function siteMatches(a?: string | null, b?: string | null): boolean {
  const na = normalizeSiteUrl(a);
  const nb = normalizeSiteUrl(b);
  if (!na || !nb) {
    return false;
  }
  return na === nb || na.includes(nb) || nb.includes(na);
}
