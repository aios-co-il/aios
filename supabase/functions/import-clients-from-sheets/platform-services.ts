/** The sheet's platform column as client service keys. */

const SERVICE_BY_PLATFORM: Record<string, string> = {
  SEO: "seo",
  "PPC GOOGLE": "ppc_google",
  "PPC GOOLE": "ppc_google", // typo in sheet
  "PPC META": "ppc_meta",
  META: "ppc_meta",
  SOCIAL: "social",
  "FULL SOCIAL": "full_social",
  FULLSOCIAL: "full_social",
  "SOCIAL META": "social_meta",
  AUTOMATION: "automation",
};

/** Map platform strings from the sheet to service keys, deduplicated. */
export function mapPlatformToServices(
  platformStr: string | null,
): Array<string> {
  if (!platformStr) {
    return [];
  }
  const services: Array<string> = [];
  const parts = platformStr.split("+").map((p) => p.trim().toUpperCase());
  for (const part of parts) {
    if (Object.hasOwn(SERVICE_BY_PLATFORM, part)) {
      services.push(SERVICE_BY_PLATFORM[part]);
    }
  }
  return [...new Set(services)];
}
