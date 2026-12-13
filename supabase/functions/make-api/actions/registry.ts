// Every make-api action by name. A Map, so a name such as "toString" is unknown.
import type { Action } from "../request.ts";
import { activateScenario } from "./activate.ts";
import {
  getConnectionDetails,
  getScenarioBlueprint,
  runScenario,
  testConnection,
} from "./basic.ts";
import { cloneScenario } from "./clone-scenario.ts";
import { createGoogleAdsScenario } from "./create-scenario.ts";
import { listGoogleAdsAccounts } from "./google-ads-accounts.ts";
import { runAndSyncGoogleAds, runGoogleAdsSync } from "./google-ads-runs.ts";
import { patchScenarioBlueprint } from "./patch-blueprint.ts";
import {
  listConnections,
  listGoogleAdsConnections,
  listGoogleAdsScenarios,
  listScenarios,
} from "./team-lists.ts";

export const ACTIONS = new Map<unknown, Action>([
  ["test_connection", testConnection],
  ["list_connections", listConnections],
  ["get_connection_details", getConnectionDetails],
  ["list_scenarios", listScenarios],
  ["run_scenario", runScenario],
  ["activate_scenario", activateScenario],
  ["list_google_ads_connections", listGoogleAdsConnections],
  ["list_google_ads_accounts", listGoogleAdsAccounts],
  ["list_google_ads_scenarios", listGoogleAdsScenarios],
  ["run_google_ads_sync", runGoogleAdsSync],
  ["create_google_ads_scenario", createGoogleAdsScenario],
  ["get_scenario_blueprint", getScenarioBlueprint],
  ["clone_scenario", cloneScenario],
  ["run_and_sync_google_ads", runAndSyncGoogleAds],
  ["patch_scenario_blueprint", patchScenarioBlueprint],
]);
