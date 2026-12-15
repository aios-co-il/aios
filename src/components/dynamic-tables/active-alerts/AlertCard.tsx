import {
  AlertTriangle,
  Ban,
  CheckCircle,
  CreditCard,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
} from "lucide-react";

import { METRIC_LABELS, formatValue } from "./alertMetrics";
import type { TriggeredAlert } from "./types";

/** One fired alert: a red block banner, or a red/green change line. */
export function AlertCard(props: TriggeredAlert) {
  if (props.isBlocking) {
    return <BlockingCard {...props} />;
  }
  const { alert, campaignName, currentValue, previousValue, changePercent } =
    props;
  const Icon = props.isNegative ? AlertTriangle : CheckCircle;
  const TrendIcon = changePercent > 0 ? TrendingUp : TrendingDown;
  return (
    <div
      className={`rounded-lg p-3 flex items-start gap-3 ${
        props.isNegative
          ? "bg-destructive/10 border border-destructive/30 text-destructive"
          : "bg-green-500/10 border border-green-500/30 text-green-700 dark:text-green-400"
      }`}
    >
      <Icon className="h-5 w-5 mt-0.5 flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="font-medium flex items-center gap-2 flex-wrap">
          {campaignName && (
            <span
              className={`text-xs px-2 py-0.5 rounded ${
                props.isNegative ? "bg-destructive/20" : "bg-green-500/20"
              }`}
            >
              {campaignName}
            </span>
          )}
          {alert.name}
          <TrendIcon className="h-4 w-4" />
          <span className="text-sm">
            {changePercent > 0 ? "+" : ""}
            {changePercent.toFixed(1)}%
          </span>
        </div>
        <div className="text-sm opacity-80">
          {METRIC_LABELS[alert.metric] || alert.metric}:{" "}
          {formatValue(currentValue, alert.metric)} (לפני:{" "}
          {formatValue(previousValue, alert.metric)})
        </div>
      </div>
    </div>
  );
}

/** A blocked account or campaign, with an icon by the kind of block. */
function BlockingCard({ alert, campaignName, blockingReason }: TriggeredAlert) {
  const Icon = blockIcon(blockingReason);
  return (
    <div className="rounded-lg p-3 flex items-start gap-3 bg-destructive/10 border border-destructive/30 text-destructive">
      <Icon className="h-5 w-5 mt-0.5 flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="font-medium">
          {campaignName && (
            <span className="text-xs bg-destructive/20 px-2 py-0.5 rounded ml-2">
              {campaignName}
            </span>
          )}
          {blockingReason || alert.name}
        </div>
        <div className="text-sm opacity-80">
          {blockingReason
            ? "יש לבדוק את החשבון בממשק הפרסום של מטא"
            : "אין נתונים חדשים - ייתכן שיש חסימת חשבון או בעיית אשראי"}
        </div>
      </div>
    </div>
  );
}

/** Card for payment blocks, shield for policy and security, ban otherwise. */
function blockIcon(reason: string | undefined) {
  if (reason?.includes("אשראי") || reason?.includes("תשלום")) {
    return CreditCard;
  }
  if (reason?.includes("מדיניות") || reason?.includes("אבטחה")) {
    return ShieldAlert;
  }
  return Ban;
}
