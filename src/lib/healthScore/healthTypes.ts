export type OverallStatus = "green" | "yellow" | "red";

export type FlagKey =
  | "sensitive"
  | "complaint"
  | "urgent_treatment"
  | "performance_medium_drop"
  | "performance_significant_drop"
  | "performance_sharp_drop"
  | "no_touch_campaign"
  | "drop_no_action"
  | "seo_stable"
  | "seo_down"
  | "no_communication_30d"
  | "no_communication_45d"
  | "seo_no_up_2months";

export interface HealthInput {
  /** Latest communication log status */
  communicationStatus: "normal" | "sensitive" | "complaint" | null;
  /** Days since last communication log entry */
  daysSinceLastCommunication: number | null;
  /** Services the client has: 'performance' | 'seo' | 'social' */
  services: Array<string>;
  /** % change in leads/results: negative = drop. e.g. -35 means 35% drop */
  performanceChangePct: number | null;
  /** Days since last campaign edit/touch (null = unknown / no data) */
  daysSinceLastCampaignTouch: number | null;
  /** Last 3 months of SEO status, most recent first */
  seoHistory: Array<"up" | "stable" | "down">;
}

export interface HealthResult {
  score: number;
  status: OverallStatus;
  flags: Array<FlagKey>;
}
