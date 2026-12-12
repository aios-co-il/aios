// What a make-api request carries, and what each action runs with.

/** The JSON body a caller sends. */
export interface MakeAPIRequest {
  action:
    | "test_connection"
    | "list_connections"
    | "list_scenarios"
    | "run_scenario"
    | "get_connection_details"
    | "list_google_ads_connections"
    | "list_google_ads_accounts"
    | "list_google_ads_scenarios"
    | "run_google_ads_sync"
    | "create_google_ads_scenario"
    | "run_and_sync_google_ads"
    | "clone_scenario"
    | "get_scenario_blueprint"
    | "activate_scenario"
    | "patch_scenario_blueprint";
  api_token?: string;
  team_id?: string;
  region?: string;
  scenario_id?: string;
  connection_id?: string;
  data?: Record<string, unknown>;
  table_id?: string;
  tenant_id?: string;
  customer_id?: string;
  date_range?: string;
  webhook_url?: string;
  webhook_secret?: string;
  scenario_name?: string;
  template_scenario_id?: string;
  campaign_type?: "leads" | "ecommerce";
  start_date?: string;
  end_date?: string;
}

/** The body fields the actions read; campaign_type defaults to "leads". */
export type RequestFields = Omit<
  MakeAPIRequest,
  "api_token" | "team_id" | "region"
>;

/** The Make account the request runs with. */
export type MakeAccount = { apiToken: string; teamId: string; region: string };

/** An action's input: the request fields and the Make account. */
export type ActionInput = { fields: RequestFields; account: MakeAccount };

/** A 400 with this error, or the result to answer with. */
export type ActionOutcome = { error: string } | { result: unknown };

/** One make-api action. */
export type Action = (input: ActionInput) => Promise<ActionOutcome>;

/** The fields of the body; a null body throws, as the handler always did. */
export function requestFields(body: MakeAPIRequest): RequestFields {
  const {
    action,
    scenario_id,
    connection_id,
    data,
    table_id,
    tenant_id,
    customer_id,
    date_range,
    webhook_url,
    webhook_secret,
    scenario_name,
    template_scenario_id,
    campaign_type = "leads",
    start_date,
    end_date,
  } = body;
  return {
    action,
    scenario_id,
    connection_id,
    data,
    table_id,
    tenant_id,
    customer_id,
    date_range,
    webhook_url,
    webhook_secret,
    scenario_name,
    template_scenario_id,
    campaign_type,
    start_date,
    end_date,
  };
}
