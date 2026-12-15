import {
  AlertTriangle,
  Ban,
  CreditCard,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
} from "lucide-react";

import type { TriggeredAlert } from "../active-alerts/types";

/** Compact badges for a table card: blocks first, then metric changes. */
export function CardAlertBadges({ alerts }: { alerts: Array<TriggeredAlert> }) {
  const blocking = alerts.filter((t) => t.isBlocking);
  const performance = alerts.filter((t) => !t.isBlocking);
  return (
    <div className="flex flex-wrap gap-1 mt-2">
      {blocking.map((item, idx) => (
        <BlockBadge key={`block-${idx}`} item={item} />
      ))}
      {performance.map((item, idx) => (
        <ChangeBadge key={idx} item={item} />
      ))}
    </div>
  );
}

/** A red badge naming the blocked campaign, with the reason as its title. */
function BlockBadge({ item }: { item: TriggeredAlert }) {
  const Icon = blockIcon(item.blockingReason);
  return (
    <div
      className="flex items-center gap-1 px-2 py-0.5 bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 rounded-full text-xs"
      title={item.blockingReason}
    >
      <Icon className="h-3 w-3" />
      <span>{item.campaignName ? `חסימה: ${item.campaignName}` : "חסימה"}</span>
    </div>
  );
}

/** A red or green badge with the change in percent. */
function ChangeBadge({ item }: { item: TriggeredAlert }) {
  const Icon = item.isNegative
    ? AlertTriangle
    : item.changePercent > 0
      ? TrendingUp
      : TrendingDown;
  return (
    <div
      className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-xs ${
        item.isNegative
          ? "bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400"
          : "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400"
      }`}
    >
      <Icon className="h-3 w-3" />
      <span>
        {item.changePercent > 0 ? "+" : ""}
        {item.changePercent.toFixed(0)}%
      </span>
    </div>
  );
}

/** Card for payment blocks, shield for policy, ban otherwise. */
function blockIcon(reason: string | undefined) {
  if (reason?.includes("אשראי") || reason?.includes("תשלום")) {
    return CreditCard;
  }
  return reason?.includes("מדיניות") ? ShieldAlert : Ban;
}
