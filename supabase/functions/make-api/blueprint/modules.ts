// Recognising Google Ads connections and Google Ads / HTTP modules by name.

// Google Ads related app names in Make.com
const GOOGLE_ADS_APP_NAMES = [
  "google-ads",
  "google ads",
  "googleads",
  "adwords",
  "google-ads-reports",
];

/** Whether a Make connection belongs to a Google Ads app. */
export function isGoogleAdsConnection(connection: any): boolean {
  const appName = (
    connection.accountName ||
    connection.typeName ||
    connection.name ||
    ""
  ).toLowerCase();
  return GOOGLE_ADS_APP_NAMES.some((name) => appName.includes(name));
}

/** Whether a blueprint module is a Google Ads one. */
export function isGoogleAdsModule(moduleName: string): boolean {
  if (!moduleName) {
    return false;
  }
  const lowerName = moduleName.toLowerCase();
  return (
    lowerName.includes("google-ads") ||
    lowerName.includes("googleads") ||
    lowerName.includes("adwords") ||
    lowerName.includes("google-ads-reports")
  );
}

/** Whether a blueprint module is an HTTP one. */
export function isHttpModule(moduleName: string): boolean {
  if (!moduleName) {
    return false;
  }
  const lowerName = moduleName.toLowerCase();
  return (
    lowerName.includes("http:") ||
    lowerName === "http:actionmakerequest" ||
    lowerName.includes("http")
  );
}
