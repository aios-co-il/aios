import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { AudioEngine } from "../../../../../supabase/functions/_shared/transcription-engines/engines.ts";

const POLL_WHILE_RUNNING_MS = 5_000;
// As claimEngineRun: a run this old died, and can be started again.
const STALE_RUN_MS = 10 * 60 * 1000;

/** Whether an engine is transcribing right now. */
export function isRunning(row: { status: string; updated_at: string }) {
  return (
    row.status === "processing" &&
    Date.now() - new Date(row.updated_at).getTime() < STALE_RUN_MS
  );
}

function transcriptsKey(recordingId: string) {
  return ["recording-transcripts", recordingId];
}

/** The recording's transcripts per engine, refreshed while an engine is running. */
export function useRecordingTranscripts(tenantId: string, recordingId: string) {
  return useQuery({
    queryKey: transcriptsKey(recordingId),
    queryFn:
      tenantId && recordingId
        ? async () => {
            const { data, error } = await supabase
              .from("recording_transcripts")
              .select(
                "id, engine, status, transcript, cost_usd, error, updated_at",
              )
              .eq("tenant_id", tenantId)
              .eq("recording_id", recordingId);
            if (error) {
              throw error;
            }
            return data;
          }
        : skipToken,
    refetchInterval: (query) =>
      query.state.data?.some(isRunning) ? POLL_WHILE_RUNNING_MS : false,
  });
}

/** Starts an engine on the recording; its transcript arrives in the list. */
export function useRunEngine(recordingId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (engine: AudioEngine) => {
      const { error } = await supabase.functions.invoke(
        "transcribe-recording",
        { body: { recording_id: recordingId, engine } },
      );
      if (error) {
        throw error;
      }
    },
    onError: () => toast.error("התמלול לא התחיל. אפשר לנסות שוב."),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: transcriptsKey(recordingId) }),
  });
}

/** Makes a transcript the recording's own, on every row of the meeting. */
export function useApplyTranscript(
  tenantId: string,
  recordingIds: Array<string>,
  onApplied: (transcript: string) => void,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (transcript: string) => {
      const { data, error } = await supabase
        .from("zoom_recordings")
        .update({ transcription: transcript })
        .eq("tenant_id", tenantId)
        .in("id", recordingIds)
        .select("id");
      if (error) {
        throw error;
      }
      // RLS answers a refused update with no rows instead of an error.
      if (!data.length) {
        throw new Error("אין הרשאה לשנות את ההקלטה");
      }
      return transcript;
    },
    onSuccess: (transcript) => {
      toast.success("התמלול הוחלף. אפשר לסכם מחדש ממנו.");
      queryClient.invalidateQueries({ queryKey: ["recordings"] });
      queryClient.invalidateQueries({ queryKey: ["client-recordings"] });
      onApplied(transcript);
    },
    onError: (e: Error) => toast.error(`ההחלפה נכשלה: ${e.message}`),
  });
}
