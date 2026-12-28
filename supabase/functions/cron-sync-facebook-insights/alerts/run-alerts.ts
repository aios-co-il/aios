import type {
  CampaignStatus,
  InsightRecord,
} from "../../_shared/fbInsights.ts";
import type { InsightsDb, InsightsTable } from "../context.ts";
import type { AccountStatus } from "../../_shared/fb-insights/account-status.ts";
import { alertAccountProblem } from "./account-alert.ts";
import { alertCampaignStatuses } from "./campaign-status.ts";
import { checkReportAlerts } from "./report-alerts.ts";
import { alertSpendDrop } from "./spend-drop.ts";

/** What a synced table's alerts read. */
export type AlertInput = {
  adAccountId: string;
  accessToken: string;
  account: AccountStatus;
  previousAccountStatus: string | null;
  campaignStatuses: Record<string, CampaignStatus>;
  insights: Array<InsightRecord>;
};

/**
 * The account billing alert, Meta's campaign status alerts, the spend-drop
 * alert and the table's report_alerts, in that order. Each logs its own
 * failure and never stops the others.
 */
export async function runTableAlerts(
  supabase: InsightsDb,
  table: InsightsTable,
  input: AlertInput,
): Promise<void> {
  const campaignInsights = input.insights.filter(
    (row) => (row.entity_level || "campaign") === "campaign",
  );
  await alertAccountProblem(supabase, table, input);
  await alertCampaignStatuses(supabase, table, input);
  await alertSpendDrop(
    supabase,
    table,
    input.campaignStatuses,
    campaignInsights,
  );
  await checkReportAlerts(supabase, table, campaignInsights);
}
