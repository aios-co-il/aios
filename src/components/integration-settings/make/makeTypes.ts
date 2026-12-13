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

/**
 * The account a make-api call runs with: a token typed on this screen with
 * its team, else the tenant's saved account, which make-api reads itself
 * from tenantId so the browser never holds the saved token.
 */
export interface MakeCredentials {
  apiToken: string;
  teamId: string;
  region: string;
  tenantId?: string | null;
}

/** The tenant's make_api row as make_settings_status returns it: no token, only whether one is saved. */
export interface MakeSettingsStatus {
  id: string;
  is_active: boolean;
  has_token: boolean;
  settings: Partial<Omit<MakeSavedSettings, "api_token">>;
}

export const REGIONS = [
  { value: "eu1", label: "EU1 (Europe)" },
  { value: "eu2", label: "EU2 (Europe)" },
  { value: "us1", label: "US1 (United States)" },
  { value: "us2", label: "US2 (United States)" },
];
