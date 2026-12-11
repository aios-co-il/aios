import type { Tables } from "@/integrations/supabase/types";

/** A goals row as the editor reads it; older rows may lack engine columns. */
export type GoalRow = Partial<Tables<"goals">>;

/** Statuses a saved goal can be set to. */
export const GOAL_STATUSES: Array<{ value: string; label: string }> = [
  { value: "active", label: "פעיל" },
  { value: "in_progress", label: "בעבודה" },
  { value: "blocked", label: "חסום" },
  { value: "paused", label: "מושהה" },
  { value: "completed", label: "הושלם" },
  { value: "cancelled", label: "בוטל" },
];

/** Priorities a saved goal can take. */
export const GOAL_PRIORITIES: Array<{ value: string; label: string }> = [
  { value: "urgent", label: "דחוף" },
  { value: "high", label: "גבוה" },
  { value: "normal", label: "רגיל" },
  { value: "low", label: "נמוך" },
];

/** Hebrew names of the goal engine's states. */
export const ENGINE_LABELS: Record<string, string> = {
  PLANNING: "מתכנן",
  EXECUTING: "מבצע",
  VERIFYING: "מאמת",
  REPLANNING: "מתכנן מחדש",
  BLOCKED: "חסום",
  COMPLETED: "הושלם",
  AWAITING_BRAIN: "ממתין למוח (Cursor)",
};
