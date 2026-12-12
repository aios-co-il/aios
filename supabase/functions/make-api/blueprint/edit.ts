// Edits clone_scenario and patch_scenario_blueprint both make to a template's
// blueprint: unwrap it, point its Google Ads module at the connection and
// customer, and give its HTTP module a body Make can fill in.
import { isGoogleAdsModule } from "./modules.ts";

const METRICS_FOR_LEADS = [
  "metrics.impressions",
  "metrics.clicks",
  "metrics.cost_micros",
  "metrics.conversions",
  "metrics.ctr",
  "metrics.average_cpc",
];

const METRICS_FOR_ECOMMERCE = [
  "metrics.impressions",
  "metrics.clicks",
  "metrics.cost_micros",
  "metrics.conversions",
  "metrics.conversions_value",
  "metrics.all_conversions",
  "metrics.all_conversions_value",
];

/** The metrics a Google Ads report asks for, by campaign type. */
export function metricsFor(campaign_type: string | undefined): Array<string> {
  return campaign_type === "ecommerce"
    ? [...METRICS_FOR_ECOMMERCE]
    : [...METRICS_FOR_LEADS];
}

/**
 * The blueprint itself: the API answers {code, response: {blueprint}}, at
 * times as a JSON string, and Make refuses the wrapper's fields on create.
 */
export function unwrapBlueprint(blueprintResponse: any): any {
  let blueprintData = blueprintResponse;
  if (typeof blueprintResponse === "string") {
    blueprintData = JSON.parse(blueprintResponse);
  }

  if (blueprintData.response?.blueprint) {
    blueprintData = blueprintData.response.blueprint;
  } else if (blueprintData.blueprint) {
    blueprintData = blueprintData.blueprint;
  }

  delete blueprintData.code;
  delete blueprintData.response;
  return blueprintData;
}

/** Points the module at the connection; a connection id that is not a number is only logged. */
export function setConnection(module: any, connectionId: string | undefined) {
  if (!connectionId) {
    return;
  }
  const parsedConnectionId = parseInt(connectionId, 10);
  if (Number.isNaN(parsedConnectionId)) {
    console.warn(`Invalid connection_id provided: ${connectionId}`);
    return;
  }
  if (!module.metadata) {
    module.metadata = {};
  }
  if (!module.parameters) {
    module.parameters = {};
  }
  module.metadata.connection = { id: parsedConnectionId };
  module.parameters.__IMTCONN__ = parsedConnectionId;
}

/** Sets every customer id field the Google Ads module reads, without dashes. */
export function setCustomer(mapper: any, customerId: string) {
  const formattedCustomerId = customerId.replace(/-/g, "");
  mapper.customerId = formattedCustomerId;
  mapper.customer_id = formattedCustomerId;
  mapper.accountId = formattedCustomerId;
}

/** Adds segments.date (daily rows) and the campaign id/name attributes when missing. */
export function ensureDailyCampaignRows(mapper: any) {
  if (!mapper.segments || !Array.isArray(mapper.segments)) {
    mapper.segments = ["segments.date"];
  } else if (!mapper.segments.includes("segments.date")) {
    mapper.segments.push("segments.date");
  }
  if (!mapper.attributes || !Array.isArray(mapper.attributes)) {
    mapper.attributes = ["campaign.id", "campaign.name"];
  }
}

/** The id of the flow's first Google Ads module, or 3. */
export function googleAdsModuleId(flow: Array<any>): unknown {
  return (
    flow.find((m: any) => m.module && isGoogleAdsModule(m.module))?.id || 3
  );
}

/**
 * The HTTP module's raw JSON body. Make does not support toJSON/map/$merge,
 * so each record field is a direct reference to the Google Ads module's output.
 */
export function webhookBody(
  gid: unknown,
  head: { table_id: string; campaign_type?: string; tenant_id?: string },
  extra = "",
): string {
  const tenantPart = head.tenant_id ? `,"tenant_id":"${head.tenant_id}"` : "";
  return `{"table_id":"${head.table_id}","campaign_type":"${head.campaign_type || "leads"}"${tenantPart}${extra},"records":[{"date":"{{${gid}.dimensions.date}}","campaign_id":"{{${gid}.dimensions.campaignId}}","campaign_name":"{{${gid}.dimensions.campaignName}}","impressions":"{{${gid}.metrics.impressions}}","clicks":"{{${gid}.metrics.clicks}}","cost":"{{${gid}.metrics.cost}}","conversions":"{{${gid}.metrics.conversions}}","ctr":"{{${gid}.metrics.ctr}}","average_cpc":"{{${gid}.metrics.averageCpc}}","cost_micros":"{{${gid}.metrics.costMicros}}","conversions_value":"{{${gid}.metrics.conversionsValue}}","all_conversions":"{{${gid}.metrics.allConversions}}"}]}`;
}
