/** Normalize the domain comparison used before linking an Ahrefs report. */
export const normalizeDomain = (s: string | null | undefined) =>
  (s || "")
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/.*$/, "")
    .trim();
