/** Hebrew label per goal priority. */
export const PRIORITY_LABELS: Record<string, string> = {
  high: "גבוהה",
  medium: "בינונית",
  low: "נמוכה",
};

/** Badge variant per goal priority. */
export const PRIORITY_COLORS: Record<
  string,
  "destructive" | "default" | "secondary"
> = {
  high: "destructive",
  medium: "default",
  low: "secondary",
};

/** Hebrew label per goal status. */
export const STATUS_LABELS: Record<string, string> = {
  active: "פעילה",
  paused: "מושהית",
  done: "הושלמה",
};

/** Accept only the goal priorities offered by the editor. */
export function isGoalPriority(
  value: string,
): value is "high" | "medium" | "low" {
  return value === "high" || value === "medium" || value === "low";
}
