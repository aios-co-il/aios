import type { PulseGoalDisplayRow, PulseSnapshotRow } from "./types";

export function formatMetaChangeDate(
  row: PulseSnapshotRow | PulseGoalDisplayRow,
): string | null {
  if (!row.last_meta_change_at) {
    return null;
  }
  return new Date(row.last_meta_change_at).toLocaleDateString("he-IL", {
    timeZone: "Asia/Jerusalem",
    day: "numeric",
    month: "numeric",
    year: "numeric",
  });
}

export function formatMetaChangeDetails(
  row: PulseSnapshotRow | PulseGoalDisplayRow,
): string {
  if (row.last_meta_change_at) {
    const when = new Date(row.last_meta_change_at).toLocaleString("he-IL", {
      timeZone: "Asia/Jerusalem",
      dateStyle: "short",
      timeStyle: "short",
    });
    const lines = [
      `תאריך: ${when}`,
      `סוג: ${row.last_meta_change_type || "שינוי"}`,
    ];
    if (row.last_meta_change_object) {
      lines.push(`אובייקט: ${row.last_meta_change_object}`);
    }
    if (row.last_meta_change_actor) {
      lines.push(`מי ביצע: ${row.last_meta_change_actor}`);
    }
    return lines.join("\n");
  }
  if (row.meta_change_availability === "no_campaign_change_in_30d") {
    return "לא נמצא שינוי במטה ב-30 הימים האחרונים";
  }
  if (row.meta_change_availability === "not_applicable") {
    return "לא רלוונטי";
  }
  return "לא זמין";
}

export function metaChangeSummary(
  row: PulseSnapshotRow | PulseGoalDisplayRow,
): string {
  if (row.last_meta_change_at) {
    return formatMetaChangeDate(row) || "—";
  }
  if (row.meta_change_availability === "no_campaign_change_in_30d") {
    return "לא נמצא";
  }
  if (row.meta_change_availability === "not_applicable") {
    return "—";
  }
  return "לא זמין";
}

export function formatMetaChange(row: PulseSnapshotRow): string {
  if (row.last_meta_change_at) {
    const when = new Date(row.last_meta_change_at).toLocaleString("he-IL", {
      timeZone: "Asia/Jerusalem",
      dateStyle: "short",
      timeStyle: "short",
    });
    const type = row.last_meta_change_type || "שינוי";
    const object = row.last_meta_change_object
      ? ` (${row.last_meta_change_object})`
      : "";
    return `${when} — ${type}${object}`;
  }
  if (row.meta_change_availability === "no_campaign_change_in_30d") {
    return "לא נמצא ב-30 יום";
  }
  if (row.meta_change_availability === "not_applicable") {
    return "—";
  }
  return "לא זמין";
}
