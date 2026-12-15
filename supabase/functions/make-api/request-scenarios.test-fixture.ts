// Seeded make-api requests for the characterization test: every action (and
// an unknown one), each optional field present or missing, sent or saved Make
// credentials, and the caller signed in, signed out or without a header.
import type { Route } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { pick, rng } from "../_shared/testing/seeded.ts";
import { makeRoutes } from "./make-routes.test-fixture.ts";

export type Scenario = { request: Request; routes: Array<Route> };

const ACTIONS = [
  "test_connection",
  "list_connections",
  "list_scenarios",
  "run_scenario",
  "get_connection_details",
  "list_google_ads_connections",
  "list_google_ads_accounts",
  "list_google_ads_scenarios",
  "run_google_ads_sync",
  "create_google_ads_scenario",
  "run_and_sync_google_ads",
  "clone_scenario",
  "get_scenario_blueprint",
  "activate_scenario",
  "patch_scenario_blueprint",
  "delete_everything",
  undefined,
];

const TENANT = "11111111-1111-4111-8111-111111111111";

type Rnd = () => number;

/** The value from `values`, or undefined with probability `miss`. */
function maybe<T>(rnd: Rnd, values: ReadonlyArray<T>, miss = 0.25) {
  return rnd() < miss ? undefined : pick(rnd, values);
}

function body(rnd: Rnd): Record<string, unknown> {
  const sent = rnd() < 0.6;
  return {
    action: pick(rnd, ACTIONS),
    api_token: sent ? maybe(rnd, ["tok-sent"], 0.1) : undefined,
    team_id: maybe(rnd, ["42", "0", "x7"], 0.2),
    region: maybe(rnd, ["eu1", "eu2", "us1", "us2", "mars"], 0.4),
    tenant_id: maybe(rnd, [TENANT, "not-a-uuid"], 0.3),
    scenario_id: maybe(rnd, ["501", "abc"]),
    connection_id: maybe(rnd, ["77", "0", "nope"]),
    data: maybe(rnd, [{ a: 1 }, { table_id: "inner" }, null], 0.5),
    table_id: maybe(rnd, ["tbl-0123456789", "t1"]),
    customer_id: maybe(rnd, ["123-456-7890", "9988776655"]),
    date_range: maybe(rnd, ["LAST_7_DAYS"], 0.6),
    webhook_url: maybe(rnd, ["https://hook.test/in"]),
    webhook_secret: maybe(rnd, ["s3cret"], 0.5),
    scenario_name: maybe(rnd, ["My sync"], 0.5),
    template_scenario_id: maybe(rnd, ["900", "901"]),
    campaign_type: maybe(rnd, ["leads", "ecommerce", "other", null, ""], 0.4),
    start_date: maybe(rnd, ["2026-03-05T12:00:00", "bad-date"], 0.5),
    end_date: maybe(rnd, ["2026-04-01T12:00:00"], 0.4),
  };
}

/** The request and the network for one seed. */
export function scenario(seed: number): Scenario {
  const rnd = rng(seed);
  for (let i = 0; i < 5; i++) {
    rnd();
  }
  if (rnd() < 0.03) {
    return {
      request: new Request("http://edge.test/make-api", { method: "OPTIONS" }),
      routes: [],
    };
  }
  const auth = rnd();
  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  if (auth > 0.04) {
    headers.authorization = auth < 0.08 ? "Bearer bad-token" : "Bearer jwt";
  }
  const request = new Request("http://edge.test/make-api", {
    method: "POST",
    headers,
    body: rnd() < 0.03 ? "{not json" : JSON.stringify(body(rnd)),
  });
  return { request, routes: makeRoutes(rnd) };
}
