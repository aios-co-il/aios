import { CampaignOffBadge } from "@/components/reports/CampaignOffBadge";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { isCampaignOff } from "@/lib/campaignOffState";
import {
  campaignDeliveryStatusLabel,
  type PulseCampaignGoal,
  type PulseCampaignGoalRow,
} from "@/lib/pulseCampaignGoals";
import {
  formatPulseMoney,
  pulseSpendColumnLabel,
  type PulsePeriod,
} from "@/lib/pulseDashboard";
import {
  efficiencyColumnLabel,
  formatDate,
  formatEfficiency,
  formatNumber,
  outcomeColumnLabel,
  platformLabel,
} from "./labels";
import { PlatformIcon } from "./PlatformIcon";

/** One goal's campaigns: spend, outcomes, revenue, efficiency and dates. */
export function CampaignGoalTable({
  goal,
  campaigns,
  period,
}: {
  goal: PulseCampaignGoal;
  campaigns: Array<PulseCampaignGoalRow>;
  period: PulsePeriod;
}) {
  const spendLabel = pulseSpendColumnLabel(period).split(" ")[0];
  const outcomeLabel = outcomeColumnLabel(
    goal,
    campaigns[0]?.outcome_kind ?? null,
  );
  const showRevenue = goal === "ecommerce";

  return (
    <div className="overflow-x-auto rounded-md border">
      <Table dir="rtl">
        <TableHeader>
          <TableRow className="bg-muted/40 hover:bg-muted/40">
            <TableHead className="text-right whitespace-nowrap">
              קמפיין
            </TableHead>
            <TableHead className="text-right whitespace-nowrap">
              פלטפורמה
            </TableHead>
            <TableHead className="text-right whitespace-nowrap">מצב</TableHead>
            <TableHead className="text-right whitespace-nowrap">
              {spendLabel}
            </TableHead>
            <TableHead className="text-right whitespace-nowrap">
              {outcomeLabel}
            </TableHead>
            {showRevenue ? (
              <TableHead className="text-right whitespace-nowrap">
                הכנסה
              </TableHead>
            ) : null}
            <TableHead className="text-right whitespace-nowrap">
              {efficiencyColumnLabel(
                campaigns[0] ?? ({ goal } as PulseCampaignGoalRow),
              )}
            </TableHead>
            <TableHead className="text-right whitespace-nowrap">
              נתונים עד
            </TableHead>
            <TableHead className="text-right whitespace-nowrap">
              שינוי אחרון
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {campaigns.map((row) => (
            <TableRow key={row.campaign_key}>
              <TableCell
                className="font-medium max-w-[12rem] truncate"
                title={row.campaign_name}
              >
                {row.campaign_name}
              </TableCell>
              <TableCell>
                <span className="inline-flex items-center gap-1 text-xs">
                  <PlatformIcon platform={row.platform} />
                  {platformLabel(row.platform)}
                </span>
              </TableCell>
              <TableCell>
                <Badge variant="outline" className="text-[10px] font-normal">
                  {campaignDeliveryStatusLabel(
                    row.delivery_status || "unknown",
                  )}
                </Badge>
                <CampaignOffBadge
                  off={isCampaignOff({ deliveryStatus: row.delivery_status })}
                />
              </TableCell>
              <TableCell className="tabular-nums">
                {formatPulseMoney(row.spend_7d)}
              </TableCell>
              <TableCell className="tabular-nums">
                {formatNumber(row.outcomes_7d)}
              </TableCell>
              {showRevenue ? (
                <TableCell className="tabular-nums">
                  {formatPulseMoney(row.revenue_7d)}
                </TableCell>
              ) : null}
              <TableCell className="tabular-nums">
                {formatEfficiency(row)}
              </TableCell>
              <TableCell className="text-xs whitespace-nowrap">
                {formatDate(row.data_fresh_through)}
              </TableCell>
              <TableCell className="text-xs whitespace-nowrap">
                {formatDate(row.last_change_at)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
