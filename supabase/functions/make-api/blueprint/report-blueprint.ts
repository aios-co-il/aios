// The two-module scenario create_google_ads_scenario builds: a Google Ads
// campaign report, then an HTTP POST of its rows to the table's webhook.
import type { MakeAccount, RequestFields } from "../request.ts";

/** The fields the report scenario needs, all present. */
type ReportFields = RequestFields & {
  connection_id: string;
  customer_id: string;
  webhook_url: string;
  table_id: string;
};

/** The create-scenario payload: name, team, scheduling and blueprint. */
export function reportBlueprint(fields: ReportFields, account: MakeAccount) {
  const { scenario_name, table_id } = fields;
  const customerId = fields.customer_id.replace(/-/g, "");
  return {
    name: scenario_name || `Google Ads Sync - Table ${table_id.slice(0, 8)}`,
    teamId: parseInt(account.teamId || "0"),
    scheduling: JSON.stringify({ type: "indefinitely" }),
    blueprint: JSON.stringify({
      name: scenario_name || `Google Ads Sync`,
      flow: [reportModule(fields, customerId), webhookModule(fields)],
      metadata: {
        instant: false,
        version: 1,
        scenario: {
          roundtrips: 1,
          maxErrors: 3,
          autoCommit: true,
          autoCommitTriggerLast: true,
          sequential: false,
          confidential: false,
          dataloss: false,
          dlq: false,
          freshVariables: false,
        },
        designer: {
          orphans: [],
        },
        zone: account.region,
      },
    }),
  };
}

/** Module 1: the campaign report for the customer (id without dashes). */
function reportModule(fields: ReportFields, customerId: string) {
  return {
    id: 1,
    module: "google-ads:getReport",
    version: 1,
    parameters: {
      __IMTCONN__: parseInt(fields.connection_id),
    },
    mapper: {
      customerId,
      resource: "campaign",
      dateRangeType: fields.date_range || "LAST_30_DAYS",
      metrics: [
        "metrics.impressions",
        "metrics.clicks",
        "metrics.cost_micros",
        "metrics.conversions",
        "metrics.ctr",
        "metrics.average_cpc",
      ],
      segments: ["segments.date"],
      attributes: ["campaign.id", "campaign.name"],
    },
  };
}

/** Module 2: POSTs the report rows to the webhook, with the secret header when set. */
function webhookModule(fields: ReportFields) {
  return {
    id: 2,
    module: "http:ActionMakeRequest",
    version: 3,
    parameters: {},
    mapper: {
      url: fields.webhook_url,
      method: "POST",
      headers: [
        { name: "Content-Type", value: "application/json" },
        ...(fields.webhook_secret
          ? [{ name: "x-webhook-secret", value: fields.webhook_secret }]
          : []),
      ],
      qs: [],
      bodyType: "raw",
      parseResponse: true,
      contentType: "application/json",
      data: JSON.stringify({
        table_id: fields.table_id,
        records:
          '{{map(1.results; "item"; $merge(item.campaign; item.metrics; item.segments))}}',
      }),
    },
  };
}
