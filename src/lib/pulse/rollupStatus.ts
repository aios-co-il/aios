import type { PulseCampaignGoalRow } from "@/lib/pulseCampaignGoals";
import type { PulseStatus } from "./types";

export const PULSE_STATUS_RANK: Record<PulseStatus, number> = {
  critical: 0,
  warning: 1,
  no_data: 2,
  healthy: 3,
  inactive: 4,
};

function worstPulseStatusFromList(statuses: Array<PulseStatus>): PulseStatus {
  if (!statuses.length) {
    return "no_data";
  }
  return statuses.reduce((worst, status) =>
    PULSE_STATUS_RANK[status] < PULSE_STATUS_RANK[worst] ? status : worst,
  );
}

type CampaignRowWithDelivery = PulseCampaignGoalRow & {
  delivery_status?: string | null;
};

function isUnknownDelivery(status: string | null | undefined): boolean {
  return !status || status === "unknown" || status === "other";
}

/**
 * Rollup status reflects confirmed-active campaigns only — never flash red on
 * unknown/paused. The rows come from active report tables only, so every
 * campaign paused is a warning unless another campaign of the client on the
 * same platform is live (`liveElsewhere`).
 */
export function rollupStatusFromCampaigns(
  campaigns: Array<CampaignRowWithDelivery>,
  options: { deliveryHintsPending?: boolean; liveElsewhere?: boolean } = {},
): {
  status: PulseStatus;
  status_reason: string;
} {
  const active = campaigns.filter((row) => row.delivery_status === "active");
  const pausedOrRemoved = campaigns.filter(
    (row) =>
      row.delivery_status === "paused" ||
      row.delivery_status === "removed" ||
      row.delivery_status === "ended",
  );
  const unknown = campaigns.filter((row) =>
    isUnknownDelivery(row.delivery_status),
  );

  if (active.length) {
    const status = worstPulseStatusFromList(active.map((row) => row.status));
    const statusReason =
      active.find((row) => row.status === status)?.status_reason ||
      active[0]?.status_reason ||
      "";
    if (
      unknown.length &&
      options.deliveryHintsPending &&
      status !== "critical"
    ) {
      return {
        status: "warning",
        status_reason: "מאמתים סטטוס קמפיין לפני סיכום סופי",
      };
    }
    return { status, status_reason: statusReason };
  }

  if (pausedOrRemoved.length) {
    if (unknown.length && options.deliveryHintsPending) {
      return {
        status: "healthy",
        status_reason: "מאמתים סטטוס — הקמפיינים הפעילים מושהים",
      };
    }
    if (options.liveElsewhere) {
      return {
        status: "healthy",
        status_reason: "הקמפיינים כאן מושהים — קמפיין אחר של הלקוח באוויר",
      };
    }
    if (!unknown.length) {
      // No campaign runs: its own bucket, never red or yellow.
      return {
        status: "inactive",
        status_reason: "אין קמפיין פעיל — כל הקמפיינים מושהים",
      };
    }
    // An unknown status counts as running: classify by those campaigns.
  }

  if (unknown.length) {
    if (options.deliveryHintsPending) {
      return {
        status: "warning",
        status_reason:
          "ממתין לאימות סטטוס פעיל/מושהה — לא מסומן אדום עד שמאשרים",
      };
    }
    const worst = worstPulseStatusFromList(unknown.map((row) => row.status));
    if (worst === "critical") {
      return {
        status: "warning",
        status_reason: "נדרש אימות סטטוס קמפיין לפני התראה",
      };
    }
    return {
      status: worst,
      status_reason:
        unknown.find((row) => row.status === worst)?.status_reason ||
        unknown[0]?.status_reason ||
        "",
    };
  }

  return {
    status: "no_data",
    status_reason: "אין קמפיינים פעילים בקטגוריה",
  };
}

export function rollupNeedsDeliveryHints(
  campaigns: Array<CampaignRowWithDelivery>,
  metaTableIds: Set<string>,
): boolean {
  return campaigns.some(
    (row) =>
      metaTableIds.has(row.table_id) && isUnknownDelivery(row.delivery_status),
  );
}
