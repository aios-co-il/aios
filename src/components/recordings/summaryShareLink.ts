import { skipToken, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** The public page address for a share token, on the app's own host. */
export function summaryShareUrl(token: string): string {
  return `${window.location.origin}/shared/summary/${token}`;
}

/**
 * Returns the recording's share link, creating it (or turning it back on) when
 * needed. The page shows the transcript only when the latest call asked for it.
 */
export async function ensureSummaryShareLink(
  tenantId: string,
  recordingId: string,
  includeTranscript: boolean,
): Promise<string> {
  // The token is not in the payload, so a second call keeps the first link.
  const { data, error } = await supabase
    .from("meeting_summary_shares")
    .upsert(
      {
        tenant_id: tenantId,
        recording_id: recordingId,
        is_active: true,
        include_transcript: includeTranscript,
      },
      { onConflict: "tenant_id,recording_id" },
    )
    .select("share_token")
    .single();
  if (error) {
    throw new Error(`share link failed: ${error.message}`);
  }
  return summaryShareUrl(data.share_token);
}

/** The short summary the share dialog offers next to the full one. */
export function useSummaryShort(recordingId: string, open: boolean) {
  return useQuery({
    queryKey: ["recording-summary-short", recordingId],
    queryFn: open
      ? async () => {
          const { data, error } = await supabase
            .from("zoom_recordings")
            .select("summary_short")
            .eq("id", recordingId)
            .maybeSingle();
          if (error) {
            throw error;
          }
          return data?.summary_short ?? null;
        }
      : skipToken,
  });
}
