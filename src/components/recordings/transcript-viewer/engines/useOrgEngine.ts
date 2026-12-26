import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  isAudioEngine,
  type TranscriptionEngine,
} from "../../../../../supabase/functions/_shared/transcription-engines/engines.ts";

function engineKey(tenantId: string) {
  return ["transcription-engine", tenantId];
}

/** The engine the org chose for new meetings (tenant_transcription_settings); RLS lets members read. */
export function useOrgEngine(tenantId: string) {
  return useQuery({
    queryKey: engineKey(tenantId),
    queryFn: tenantId
      ? async (): Promise<TranscriptionEngine> => {
          const { data, error } = await supabase
            .from("tenant_transcription_settings")
            .select("engine")
            .eq("tenant_id", tenantId)
            .maybeSingle();
          if (error) {
            throw error;
          }
          return isAudioEngine(data?.engine) ? data.engine : "recall";
        }
      : skipToken,
  });
}

/** Saves the org's engine; RLS lets owners write. */
export function useSaveOrgEngine(tenantId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (engine: TranscriptionEngine) => {
      const { error } = await supabase
        .from("tenant_transcription_settings")
        .upsert({ tenant_id: tenantId, engine }, { onConflict: "tenant_id" });
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      toast.success("מנוע התמלול לפגישות הבאות נשמר");
      return queryClient.invalidateQueries({ queryKey: engineKey(tenantId) });
    },
    onError: (e: Error) => toast.error(`השמירה נכשלה: ${e.message}`),
  });
}
