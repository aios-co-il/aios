/** The body serpapi-search accepts. */
export interface SearchRequest {
  action: "test" | "search" | "bulk_search";
  /** Service-role callers only: the tenant that pays for the search. */
  tenant_id?: string;
  projectId?: string;
  keywordIds?: Array<string>;
  keyword?: string;
  domain?: string;
  country?: string;
  language?: string;
  device?: string;
}

// Location code mapping for DataForSEO
const locationCodes: Record<string, number> = {
  il: 2376, // Israel
  us: 2840, // United States
  uk: 2826, // United Kingdom
  de: 2276, // Germany
  fr: 2250, // France
  es: 2724, // Spain
  it: 2380, // Italy
  nl: 2528, // Netherlands
  au: 2036, // Australia
  ca: 2124, // Canada
};

// Language code mapping
const languageCodes: Record<string, string> = {
  he: "he",
  en: "en",
  de: "de",
  fr: "fr",
  es: "es",
  it: "it",
  nl: "nl",
};

/** DataForSEO location code for a country; Israel when unknown. */
export function locationCodeOf(country: string): number {
  return locationCodes[country] || 2376;
}

/** DataForSEO language code; Hebrew when unknown. */
export function languageCodeOf(language: string): string {
  return languageCodes[language] || "he";
}
