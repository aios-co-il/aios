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

/**
 * The tenant's Make.com connection as this panel needs it: which tenant to
 * send to make-api (it reads the saved account itself) and whether a token
 * is saved. The token never reaches the browser.
 */
export interface MakeApiSettings {
  tenant_id: string;
  has_token: boolean;
  team_id?: string;
  region?: string;
}
