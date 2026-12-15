import type {
  CampaignStatus,
  InsightRecord,
} from "../../_shared/fbInsights.ts";
import type { InsightsDb, InsightsTable } from "../context.ts";
import { activeAgent, openedThisWeek } from "./agent.ts";

const DAY_MS = 24 * 60 * 60 * 1000;

type StoppedCampaign = { name: string; recent: number; prior: number };

/**
 * A weekly agent task when running campaigns spent nothing in the last three
 * closed days (-3..-1) after spending over 5 in the seven before (-10..-4).
 */
export async function alertSpendDrop(
  supabase: InsightsDb,
  table: InsightsTable,
  campaignStatuses: Record<string, CampaignStatus>,
  campaignInsights: Array<InsightRecord>,
): Promise<void> {
  try {
    const stoppedCampaigns = stoppedSpending(
      campaignStatuses,
      campaignInsights,
    );
    if (stoppedCampaigns.length === 0) {
      return;
    }
    const taskTitle = `📉 ירידה חדה בהוצאה — חשבון ${table.name}`;
    if (await openedThisWeek(supabase, table.tenant_id, taskTitle)) {
      return;
    }
    const agent = await activeAgent(supabase, table.tenant_id);
    if (!agent) {
      return;
    }
    const list = stoppedCampaigns
      .map((c) => `• ${c.name} (הוציא ${c.prior.toFixed(2)} בשבוע הקודם)`)
      .join("\n");
    await supabase.from("agent_tasks").insert({
      tenant_id: table.tenant_id,
      agent_id: agent.id,
      title: taskTitle,
      description: `${stoppedCampaigns.length} קמפיינים פעילים בחשבון "${table.name}" הפסיקו להוציא בימים האחרונים (3 ימים שלמים מול 7 ימים קודמים):\n\n${list}\n\nכדאי לבדוק שהתקציב והאשראי תקינים.`,
      status: "open",
      priority: 2,
      task_mode: "anomaly_alert",
    });
  } catch (zeroErr: unknown) {
    console.error(
      `[spend-drop] ${table.name}:`,
      (zeroErr as { message?: string })?.message,
    );
  }
}

/** Running campaigns with no recent spend after more than 5 before. */
function stoppedSpending(
  campaignStatuses: Record<string, CampaignStatus>,
  campaignInsights: Array<InsightRecord>,
): Array<StoppedCampaign> {
  /** The UTC date `days` days ago. */
  function daysAgo(days: number): string {
    return new Date(Date.now() - days * DAY_MS).toISOString().split("T")[0];
  }
  const [recentStart, recentEnd] = [daysAgo(3), daysAgo(1)];
  const [priorStart, priorEnd] = [daysAgo(10), daysAgo(4)];
  const activeCampaignIds = new Set(
    Object.values(campaignStatuses)
      .filter(
        (c) =>
          c.configured_status === "ACTIVE" && c.effective_status === "ACTIVE",
      )
      .map((c) => c.id),
  );

  const perCampaign: Record<string, StoppedCampaign> = {};
  for (const ins of campaignInsights) {
    if (!activeCampaignIds.has(ins.campaign_id)) {
      continue;
    }
    const c = (perCampaign[ins.campaign_id] ||= {
      name: ins.campaign_name,
      recent: 0,
      prior: 0,
    });
    if (ins.date >= recentStart && ins.date <= recentEnd) {
      c.recent += ins.spend;
    } else if (ins.date >= priorStart && ins.date <= priorEnd) {
      c.prior += ins.spend;
    }
  }
  return Object.values(perCampaign).filter(
    (agg) => agg.recent === 0 && agg.prior > 5,
  );
}
