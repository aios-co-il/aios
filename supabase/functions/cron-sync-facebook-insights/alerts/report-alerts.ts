import type { InsightRecord } from "../../_shared/fbInsights.ts";
import type { InsightsDb, InsightsTable } from "../context.ts";
import {
  alertTypeLabel,
  campaignAggregates,
  firedToday,
  type ReportAlert,
  trippedValue,
} from "./report-alert-match.ts";

/**
 * The table's active report_alerts: each fires report_alert_triggered for
 * the first campaign that trips it, at most once a day.
 */
export async function checkReportAlerts(
  supabase: InsightsDb,
  table: InsightsTable,
  campaignInsights: Array<InsightRecord>,
): Promise<void> {
  try {
    const { data } = await supabase
      .from("report_alerts")
      .select("*")
      .eq("table_id", table.id)
      .eq("tenant_id", table.tenant_id)
      .eq("is_active", true);
    const alerts = (data || []) as Array<ReportAlert>;
    if (alerts.length === 0) {
      return;
    }
    const aggregates = campaignAggregates(campaignInsights);
    for (const alert of alerts) {
      if (firedToday(alert)) {
        continue;
      }
      for (const [campaignId, agg] of Object.entries(aggregates)) {
        const currentValue = trippedValue(alert, agg);
        if (currentValue === null) {
          continue;
        }
        const metric = alert.metric;
        const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
        const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
        await fetch(`${supabaseUrl}/functions/v1/trigger-automation`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${supabaseKey}`,
          },
          body: JSON.stringify({
            trigger_type: "report_alert_triggered",
            tenant_id: table.tenant_id,
            data: {
              alert_name: alert.name,
              campaign_name: agg.campaign_name,
              campaign_id: campaignId,
              alert_type: alertTypeLabel(metric),
              current_value: String(currentValue),
              previous_value: "",
              change_percent: "",
              table_name: table.name,
              metric,
              spend: agg.spend,
              leads: agg.leads,
              cost_per_lead: agg.cost_per_lead,
            },
          }),
        });
        await supabase
          .from("report_alerts")
          .update({
            last_triggered_at: new Date().toISOString(),
            last_triggered_data: {
              campaign_name: agg.campaign_name,
              campaign_id: campaignId,
              metric,
              value: currentValue,
              triggered_at: new Date().toISOString(),
            },
          })
          .eq("id", alert.id);
        // Only the first tripped campaign per alert, to avoid spam.
        break;
      }
    }
  } catch (alertError: unknown) {
    console.error(
      `⚠️ Error checking alerts for ${table.name}:`,
      (alertError as { message?: string })?.message,
    );
  }
}
