import type { DashboardCurrencies } from "@/lib/dashboardCurrencies";
import { CampaignStatusSwitch } from "../CampaignStatusSwitch";
import type { ReportCampaignRow } from "../data/reportData";
import { channelMoney } from "../metrics/reportMoney";
import type { ReportMetricKey } from "../metrics/reportMetricTypes";
import { sumFigures, type ChannelGroup } from "./groupRowsByChannel";
import { MetricCells } from "./MetricCells";
import { REPORT_CHANNEL_LABELS } from "./reportChannels";

interface GoalCampaignChannelRowsProps {
  group: ChannelGroup<ReportCampaignRow>;
  /** Show the platform's title and subtotal; off when it is the only one. */
  labelled: boolean;
  metrics: Array<ReportMetricKey>;
  currencies: DashboardCurrencies;
  /**
   * The previous period's campaigns by key, compared while set. A campaign
   * missing from it did not run then.
   */
  previous?: Map<string, ReportCampaignRow>;
}

/** One platform's campaigns in a goal table, under its name, with a subtotal. */
export function GoalCampaignChannelRows({
  group,
  labelled,
  metrics,
  currencies,
  previous,
}: GoalCampaignChannelRowsProps) {
  const label = REPORT_CHANNEL_LABELS[group.channel];
  // A platform's campaigns are all in its account's currency.
  const money = channelMoney(group.channel, currencies);
  const columns = metrics.length * (previous ? 2 : 1);
  return (
    <>
      {labelled && (
        <tr className="border-b bg-muted/40">
          <td colSpan={columns + 1} className="px-2 py-1.5">
            <span className="flex items-center gap-2 text-xs font-semibold">
              {label.mark}
              {label.name}
            </span>
          </td>
        </tr>
      )}
      {group.rows.map((row) => (
        <tr key={row.key} className="border-b last:border-0">
          <td className="max-w-[18rem] px-2 py-2.5">
            <span className="flex items-center gap-2">
              {/* The platform's on/off state, at the start of the row. */}
              <CampaignStatusSwitch on={row.on} compact />
              <span className="truncate" title={row.name}>
                {row.name}
              </span>
            </span>
          </td>
          <MetricCells
            metrics={metrics}
            figures={row.figures}
            money={money}
            previous={
              previous ? (previous.get(row.key)?.figures ?? null) : undefined
            }
          />
        </tr>
      ))}
      {labelled && (
        <tr className="border-b font-medium text-muted-foreground">
          <td className="px-2 py-2.5">סה״כ {label.name}</td>
          <MetricCells
            metrics={metrics}
            figures={sumFigures(group.rows)}
            money={money}
            previous={
              previous
                ? sumFigures(
                    [...previous.values()].filter(
                      (row) => row.channel === group.channel,
                    ),
                  )
                : undefined
            }
          />
        </tr>
      )}
    </>
  );
}
