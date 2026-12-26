// Hebrew names for the uses that write AI usage (ai_usage_log.source and Carmen's agent turns).
const LABELS: Record<string, string> = {
  "onboarding-chat": "צ'אט אונבורדינג",
  "site-chat": "צ'אט האתר",
  "carmen-realtime": "שיחה קולית עם כרמן",
  aiChat: "משימות פנימיות",
  aiTranscribe: "תמלול הודעות קוליות",
  aiDiarizeTranscribe: "תמלול פגישות",
  transcriptionEngine: "תמלול פגישות",
  aiSpeak: "הקראת תשובות",
  aiEmbed: "זיכרון וחיפוש",
  aiEmbedBatch: "זיכרון וחיפוש",
  "supplier-invoice-intake": "קליטת חשבוניות",
};

/** The Hebrew name of a use; Carmen's turns read "כרמן · <surface>", unknown sources stay as written. */
export function sourceLabel(source: string): string {
  if (source.startsWith("carmen:")) {
    return `כרמן · ${source.slice("carmen:".length)}`;
  }
  if (source.startsWith("manager_round")) {
    return "סבב מנהל";
  }
  return LABELS[source] ?? source;
}
