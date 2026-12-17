/** Normalize the domain comparison used before linking an Ahrefs report. */
export function normalizeDomain(s: string | null | undefined) {
  return (s || "")
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/.*$/, "")
    .trim();
}
