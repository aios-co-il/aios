/** A connection configured in the Make.com account. */
export interface MakeConnection {
  id: string;
  name: string;
  accountName?: string;
  accountType?: string;
  type?: string;
  typeName?: string;
  scopes?: Array<string>;
  invalid?: boolean;
}

/** A scenario in the Make.com account. */
export interface MakeScenario {
  id: string;
  name: string;
  description?: string;
  isActive?: boolean;
  isPaused?: boolean;
  scheduling?: {
    type?: string;
    interval?: number;
  };
  createdAt?: string;
  updatedAt?: string;
}

/** The `settings` JSON of the tenant's `make_api` integration row. */
export interface MakeSavedSettings {
  api_token: string;
  team_id: string;
  region: string;
  connected_at?: string;
  google_ads_template_scenario_id?: string;
  google_analytics_template_scenario_id?: string;
}

/** The account details every make-api call sends. */
export interface MakeCredentials {
  apiToken: string;
  teamId: string;
  region: string;
}

export const REGIONS = [
  { value: "eu1", label: "EU1 (Europe)" },
  { value: "eu2", label: "EU2 (Europe)" },
  { value: "us1", label: "US1 (United States)" },
  { value: "us2", label: "US2 (United States)" },
];
