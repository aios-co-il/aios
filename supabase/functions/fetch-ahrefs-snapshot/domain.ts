/** A site address as a bare host: no scheme, no www., no path, lower case. */
export function normalizeDomain(s: string | null | undefined): string {
  return (s || "")
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/.*$/, "")
    .trim();
}

/** The request headers of every Ahrefs API call. */
export function ahrefsHeaders(apiKey: string) {
  return {
    Authorization: `Bearer ${apiKey}`,
    Accept: "application/json",
  };
}
