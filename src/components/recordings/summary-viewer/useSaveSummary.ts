import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

/** Saves the summary markdown on every recording row of the meeting, then refreshes the recording lists. */
export function useSaveSummary(
  ids: Array<string>,
  apply: (summaryMd: string) => void,
  onSaved?: (summaryMd: string) => void,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (nextSummary: string) => {
      const { error } = await supabase
        .from("zoom_recordings")
        .update({ summary_md: nextSummary })
        .in("id", ids);
      if (error) {
        throw error;
      }
      return nextSummary;
    },
    onSuccess: (nextSummary) => {
      apply(nextSummary);
      queryClient.invalidateQueries({ queryKey: ["recordings"] });
      queryClient.invalidateQueries({ queryKey: ["client-recordings"] });
      onSaved?.(nextSummary);
      toast.success("הסיכום נשמר");
    },
    onError: (err: Error) => {
      toast.error(err.message || "שגיאה בשמירת הסיכום");
    },
  });
}
