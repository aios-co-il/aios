import {
  isLegacyClientCallFlag,
  stripLegacyClientCallFlag,
} from "@functions/_shared/pulse/client-call.ts";
import type { PulseSnapshotRow, PulseStatus } from "./types";

export function formatLastClientCall(
  row: Pick<PulseSnapshotRow, "last_client_call_at">,
): string {
  if (!row.last_client_call_at) {
    return "לא תועדה שיחה";
  }
  return new Date(row.last_client_call_at).toLocaleString("he-IL", {
    timeZone: "Asia/Jerusalem",
    dateStyle: "short",
    timeStyle: "short",
  });
}

/** Call-freshness flags are shown in the dedicated call column, not under הערה. */
export function filterPulseCallFlags(
  flags: Array<string> | null | undefined,
): Array<string> {
  if (!Array.isArray(flags)) {
    return [];
  }
  return flags.filter((flag) => !isLegacyClientCallFlag(flag));
}

function isPulseCriticalFlag(flag: string): boolean {
  return /קמפיין נעצר|קמפיינים נעצרו|הוצאה ללא רכישות|הוצאה ללא לידים|ROAS\)? נמוך מ-1/.test(
    flag,
  );
}

function isPulseNoDataFlag(flag: string): boolean {
  return flag.includes("אין טבלת קמפיין") || flag.includes("שגיאה בחישוב דופק");
}

/** Infer pulse status from non-call flags (mirrors campaign-pulse classification). */
export function inferPulseStatusFromFlags(
  flags: Array<string>,
): PulseStatus | null {
  if (flags.some(isPulseCriticalFlag)) {
    return "critical";
  }
  if (flags.some(isPulseNoDataFlag)) {
    return "no_data";
  }
  if (flags.length > 0) {
    return "warning";
  }
  return null;
}

/**
 * Update snapshot row after a fresh client call is logged from the dashboard.
 * The call only moves the contact indicator; the status is performance-only.
 * Rows written before AIO-227 also drop the legacy call flag and the warning it caused.
 */
export function applyClientCallToPulseSnapshot(
  snapshot: PulseSnapshotRow,
  lastClientCallAt: string,
  lastClientCallBy: string,
): PulseSnapshotRow {
  return {
    ...stripLegacyClientCallFlag(snapshot),
    last_client_call_at: lastClientCallAt,
    last_client_call_by: lastClientCallBy,
  };
}
