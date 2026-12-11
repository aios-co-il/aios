/* eslint-disable @typescript-eslint/no-explicit-any -- integration_settings is free-form JSON */

/** The CRM table whose Make.com sync is being configured. */
export interface MakeScenarioTable {
  id: string;
  name: string;
  tenant_id: string;
  integration_settings: any;
}

/** Props of the Make.com scenario settings panel. */
export interface MakeScenarioSettingsProps {
  table: MakeScenarioTable | null;
  onSync: () => void;
  isSyncing: boolean;
}

/** A scenario listed by the Make.com API. */
export interface MakeScenario {
  id: string | number;
  name: string;
}

/** The tenant's Make.com API connection settings. */
export interface MakeApiSettings {
  api_token?: string;
  team_id?: string;
  region?: string;
}
