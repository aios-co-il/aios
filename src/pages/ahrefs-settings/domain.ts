import { z } from "zod";

/** Normalize the domain comparison used before linking an Ahrefs report. */
export function normalizeDomain(s: string | null | undefined) {
  return (s || "")
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/.*$/, "")
    .trim();
}

/** Match the stored domain exactly when deciding whether a report table already exists. */
export function isAhrefsDomain(settings: unknown, domain: string) {
  return ahrefsTableSettingsSchema.parse(settings).targetDomain === domain;
}

const ahrefsTableSettingsSchema = z
  .object({
    targetDomain: z.string().optional().catch(undefined),
  })
  .catch({});
