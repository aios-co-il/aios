/** A Make scenario module, as the blueprint holds it. */
type MakeModule = {
  id?: number;
  module?: string;
  metadata?: Record<string, unknown>;
  parameters?: Record<string, unknown>;
  mapper?: Record<string, unknown>;
};

/** What one scenario run reports, and where it posts the rows. */
export type ScenarioRun = {
  tableId: string;
  tenantId: string;
  customerId: string | undefined;
  campaignType: string;
  connectionId: string | undefined;
  startDate: string;
  endDate: string;
  webhookUrl: string;
};

/** Mapper fields the runCampaignReport module does not take. */
const STALE_MAPPER_FIELDS = [
  "dateRangeType",
  "start_date",
  "end_date",
  "dateFrom",
  "dateTo",
  "customerId",
  "customer_id",
  "metrics",
  "segments",
  "attributes",
];

/** Whether the module is a Google Ads one. */
function isGoogleAdsModule(moduleName: string): boolean {
  const n = moduleName.toLowerCase();
  return (
    n.includes("google-ads") || n.includes("googleads") || n.includes("adwords")
  );
}

/** DD/MM/YYYY, the date format runCampaignReport expects. */
function formatForMake(ds: string): string {
  const d = new Date(ds);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
}

/**
 * Points the blueprint's Google Ads modules at the run's connection,
 * account and dates, and its HTTP modules at our webhook with a body that
 * maps the report's fields. Changes `flow` in place.
 */
export function patchBlueprint(
  flow: Array<MakeModule>,
  run: ScenarioRun,
): void {
  for (const mod of flow) {
    if (mod.module && isGoogleAdsModule(mod.module)) {
      patchAdsModule(mod, run);
    }
    if (mod.module && mod.module.toLowerCase().includes("http") && mod.mapper) {
      mod.mapper.url = run.webhookUrl;
      const gid =
        flow.find((m) => m.module && isGoogleAdsModule(m.module))?.id || 3;
      mod.mapper.jsonStringBodyContent = webhookBody(run, gid);
      if (mod.mapper.data) {
        delete mod.mapper.data;
      }
    }
  }
}

/** The connection, account id and date range on a Google Ads module. */
function patchAdsModule(mod: MakeModule, run: ScenarioRun): void {
  if (run.connectionId) {
    const parsedConnectionId = parseInt(String(run.connectionId), 10);
    if (!Number.isNaN(parsedConnectionId)) {
      mod.metadata ||= {};
      mod.parameters ||= {};
      mod.metadata.connection = { id: parsedConnectionId };
      mod.parameters.__IMTCONN__ = parsedConnectionId;
    }
  }
  if (!mod.mapper) {
    return;
  }
  if (run.customerId) {
    mod.mapper.accountId = run.customerId.replace(/-/g, "");
  }
  mod.mapper.startDate = formatForMake(run.startDate);
  mod.mapper.endDate = formatForMake(run.endDate);
  for (const field of STALE_MAPPER_FIELDS) {
    delete mod.mapper[field];
  }
}

/** The webhook body template, reading module `gid`'s report fields. */
function webhookBody(run: ScenarioRun, gid: number): string {
  return `{"table_id":"${run.tableId}","campaign_type":"${run.campaignType}","tenant_id":"${run.tenantId}","start_date":"${run.startDate}","end_date":"${run.endDate}","records":[{"date":"{{${gid}.dimensions.date}}","campaign_id":"{{${gid}.dimensions.campaignId}}","campaign_name":"{{${gid}.dimensions.campaignName}}","impressions":"{{${gid}.metrics.impressions}}","clicks":"{{${gid}.metrics.clicks}}","cost":"{{${gid}.metrics.cost}}","conversions":"{{${gid}.metrics.conversions}}","ctr":"{{${gid}.metrics.ctr}}","average_cpc":"{{${gid}.metrics.averageCpc}}","cost_micros":"{{${gid}.metrics.costMicros}}","conversions_value":"{{${gid}.metrics.conversionsValue}}","all_conversions":"{{${gid}.metrics.allConversions}}"}]}`;
}
