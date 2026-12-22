// What the request's summary is about: the recording's details and the
// focus points the user picked, both written into the prompt.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

const FOCUS_LABELS: Record<string, string> = {
  decisions: "החלטות שהתקבלו",
  action_items: "משימות ופעולות נדרשות",
  pain_points: "נקודות כאב של הלקוח",
  pricing: "הצעות מחיר ותמחור",
  next_steps: "שלבים הבאים",
  key_quotes: "ציטוטים מרכזיים",
};

/** The recording's topic, date, length and host, read with the caller's own client; "" without one. */
export async function loadRecordingInfo(
  supabase: SupabaseClient,
  recordingId: string | null | undefined,
): Promise<string> {
  if (!recordingId) {
    return "";
  }
  const { data: rec } = await supabase
    .from("zoom_recordings")
    .select("meeting_topic, start_time, duration, host_email")
    .eq("id", recordingId)
    .maybeSingle();
  if (!rec) {
    return "";
  }
  return `נושא הפגישה: ${rec.meeting_topic || "לא צוין"}
תאריך: ${rec.start_time ? new Date(rec.start_time).toLocaleDateString("he-IL") : "לא צוין"}
משך: ${rec.duration ? rec.duration + " דקות" : "לא צוין"}
מארח: ${rec.host_email || "לא צוין"}`;
}

/** The prompt lines for the picked focus points and the user's own focus text. */
export function buildFocusPrompt(
  focusPoints: Array<string> | null | undefined,
  customFocus: string | null | undefined,
): string {
  let focusPrompt = "";
  if (focusPoints && focusPoints.length > 0) {
    const labels = focusPoints
      .map((fp: string) => FOCUS_LABELS[fp] || fp)
      .join(", ");
    focusPrompt = `\n\nדגשים מיוחדים שיש להתמקד בהם: ${labels}`;
  }
  if (customFocus && customFocus.trim()) {
    focusPrompt += `\nדגשים נוספים מהמשתמש: ${customFocus}`;
  }
  return focusPrompt;
}
