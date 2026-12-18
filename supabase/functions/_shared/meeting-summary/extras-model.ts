const DEFAULT_EXTRAS_MODEL = "gpt-4o-mini";

export interface SummaryExtrasInput {
  apiKey: string;
  tenantId: string;
  summary: string;
  meetingDate: string | null;
  recordingId?: string;
}

/** Model for JSON extras; defaults to gpt-4o-mini (reliable json_schema). */
export function meetingSummaryExtrasModel(): string {
  const fromEnv = Deno.env.get("MEETING_SUMMARY_EXTRAS_MODEL")?.trim();
  return fromEnv || DEFAULT_EXTRAS_MODEL;
}
