export const ADS_ENTITY_LEVELS: Array<AdsEntityLevel> = [
  "campaign",
  "adset",
  "ad",
];

export const ADS_ENTITY_LEVEL_LABELS: Record<AdsEntityLevel, string> = {
  campaign: "קמפיינים",
  adset: "קבוצות מודעות",
  ad: "מודעות",
};

export const ADS_ENTITY_SEARCH_PLACEHOLDERS: Record<AdsEntityLevel, string> = {
  campaign: "חפש קמפיין...",
  adset: "חפש קבוצת מודעות...",
  ad: "חפש מודעה...",
};

export type AdsEntityLevel = "campaign" | "adset" | "ad";
