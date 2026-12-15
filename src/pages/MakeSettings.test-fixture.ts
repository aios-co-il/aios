import type { RecordedRequest } from "@/components/integration-settings/recordedSupabase.test-fixture";

/** make_settings_status's answer: the row without its token. */
const savedStatus = {
  id: "row-1",
  is_active: true,
  has_token: true,
  settings: {
    team_id: "team-1",
    region: "us1",
    google_ads_template_scenario_id: "11",
  },
};
const scenarios = [
  {
    id: 11,
    name: "Ads template",
    description: "copies ads",
    isActive: true,
    scheduling: { type: "interval", interval: 15 },
  },
  { id: 12, name: "Paused one", isPaused: true },
  { id: 13, name: "Off one" },
];
const connections = [
  { id: "c1", name: "Google", typeName: "google-ads", invalid: false },
  { id: "c2", accountName: "Broken", type: "http", invalid: true },
  { id: "c3" },
];

/** Answer the Make status, the save and each make-api action like the backend does. */
export function respond(request: RecordedRequest) {
  if (request.path === "/rest/v1/rpc/make_settings_status") {
    return { body: savedStatus };
  }
  if (request.path === "/rest/v1/rpc/update_make_settings") {
    return { body: null };
  }
  if (request.path.startsWith("/rest/v1/tenant_integrations")) {
    return { body: [] };
  }
  const body = request.body as { action?: string } | undefined;
  switch (body?.action) {
    case "list_scenarios":
      return { body: { scenarios } };
    case "list_connections":
      return { body: { connections } };
    case "test_connection":
      return { body: { success: true, user: { name: "Dana" } } };
    case "run_scenario":
      return { body: { ok: true } };
  }
  return undefined;
}
