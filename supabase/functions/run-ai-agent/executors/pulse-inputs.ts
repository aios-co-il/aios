export type GetLatestCampaignPulseArgs = {
  client_id?: string;
  client_name?: string;
  agency_id?: string;
  agency_name?: string;
  /** The pulse of one campaigner's clients (client_team), as the dashboard filters. */
  campaigner_id?: string;
  campaigner_name?: string;
  status?: "healthy" | "warning" | "critical" | "no_data" | "inactive";
};

export type AnalyzeCampaignPerformanceArgs = {
  client_id?: string;
  agency_id?: string;
  agency_name?: string;
};
