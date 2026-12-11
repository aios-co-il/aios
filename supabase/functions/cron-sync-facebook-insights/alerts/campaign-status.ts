import type { CampaignStatus } from "../../_shared/fbInsights.ts";
import type { InsightsDb, InsightsTable } from "../context.ts";
import { activeAgent, openedThisWeek } from "./agent.ts";
import type { AlertInput } from "./run-alerts.ts";

/** The effective statuses that alert, in alert order. */
const BUCKETS: Record<string, { emoji: string; label: string }> = {
  DISAPPROVED: { emoji: "❌", label: "קמפיין נדחה ע״י פייסבוק" },
  PENDING_BILLING_INFO: { emoji: "💳", label: "חסרים פרטי חיוב" },
  WITH_ISSUES: { emoji: "⚠️", label: "בעיה בקמפיין" },
};

/**
 * One agent task per campaign Meta flags (DISAPPROVED, PENDING_BILLING_INFO,
 * WITH_ISSUES) that its owner still wants running, at most once a week per
 * title. Official status signals, not spend heuristics.
 */
export async function alertCampaignStatuses(
  supabase: InsightsDb,
  table: InsightsTable,
  input: AlertInput,
): Promise<void> {
  try {
    const flagged = flaggedCampaigns(input.campaignStatuses);
    const agent = await activeAgent(supabase, table.tenant_id);
    for (const [status, campaigns] of flagged) {
      const { emoji, label } = BUCKETS[status];
      for (const campaign of campaigns) {
        const taskTitle = `${emoji} ${label}: ${campaign.name}`;
        if (await openedThisWeek(supabase, table.tenant_id, taskTitle)) {
          continue;
        }
        const extraInfo =
          status === "WITH_ISSUES"
            ? await issuesSummary(campaign.id, input.accessToken)
            : "";
        if (agent) {
          await supabase.from("agent_tasks").insert({
            tenant_id: table.tenant_id,
            agent_id: agent.id,
            title: taskTitle,
            description: `הקמפיין "${campaign.name}" (${campaign.id}) בחשבון "${table.name}" במצב: ${label} (${status}).${extraInfo}\n\nזהו אות סטטוס רשמי מפייסבוק. בדקי ועדכני את הצוות.`,
            status: "open",
            priority: 1,
            task_mode: "anomaly_alert",
          });
        }
      }
    }
  } catch (statusErr: unknown) {
    console.error(
      `[campaign-status-alert] ${table.name}:`,
      (statusErr as { message?: string })?.message,
    );
  }
}

/** Campaigns configured ACTIVE whose effective status alerts, by status. */
function flaggedCampaigns(
  campaignStatuses: Record<string, CampaignStatus>,
): Array<[string, Array<CampaignStatus>]> {
  const byStatus = new Map<string, Array<CampaignStatus>>(
    Object.keys(BUCKETS).map((status) => [status, []]),
  );
  for (const campaign of Object.values(campaignStatuses)) {
    // Skip campaigns the user paused or archived themselves.
    if (campaign.configured_status !== "ACTIVE") {
      continue;
    }
    byStatus.get(campaign.effective_status)?.push(campaign);
  }
  return [...byStatus].filter(([, campaigns]) => campaigns.length > 0);
}

/** Meta's issues_info for the campaign as a "פרטי הבעיה" line, or "". */
async function issuesSummary(
  campaignId: string,
  accessToken: string,
): Promise<string> {
  try {
    const issuesRes = await fetch(
      `https://graph.facebook.com/v21.0/${campaignId}?fields=issues_info&access_token=${accessToken}`,
    );
    const issuesData = await issuesRes.json();
    if (
      !Array.isArray(issuesData?.issues_info) ||
      issuesData.issues_info.length === 0
    ) {
      return "";
    }
    return (
      "\n\nפרטי הבעיה: " +
      issuesData.issues_info
        .map(
          (i: {
            error_summary?: string;
            error_message?: string;
            level?: string;
          }) => i.error_summary || i.error_message || i.level,
        )
        .filter(Boolean)
        .join(" | ")
    );
  } catch {
    return "";
  }
}
