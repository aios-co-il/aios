import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type {
  SharedMeetingSummary,
  SharedMeetingTask,
  SharedTaskAction,
} from "../../../supabase/functions/_shared/meeting-summary/share-types.ts";

const FUNCTION_NAME = "public-meeting-summary";

export function sharedMeetingSummaryKey(token: string | undefined) {
  return ["shared-meeting-summary", token] as const;
}

/** Reads a shared meeting summary by its link token (no sign-in). */
export function useSharedMeetingSummary(token: string | undefined) {
  return useQuery({
    queryKey: sharedMeetingSummaryKey(token),
    queryFn: token
      ? async () => {
          const { data, error } =
            await supabase.functions.invoke<SharedMeetingSummary>(
              `${FUNCTION_NAME}?token=${encodeURIComponent(token)}`,
              { method: "GET" },
            );
          if (error || !data) {
            throw error ?? new Error("empty answer");
          }
          return data;
        }
      : skipToken,
    retry: 1,
  });
}

/** Adds a task or marks one done through the link, then shows the fresh task list. */
export function useSharedTaskAction(token: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (action: SharedTaskAction) => {
      const { data, error } = await supabase.functions.invoke<{
        tasks: Array<SharedMeetingTask>;
      }>(FUNCTION_NAME, { method: "POST", body: { token, ...action } });
      if (error || !data) {
        throw error ?? new Error("empty answer");
      }
      return data.tasks;
    },
    onSuccess: (tasks) => {
      queryClient.setQueryData<SharedMeetingSummary>(
        sharedMeetingSummaryKey(token),
        (old) => (old ? { ...old, tasks } : old),
      );
    },
    onError: (error) => {
      console.error("shared summary task action failed:", error);
      toast.error("לא הצלחנו לשמור את המשימה, נסו שוב");
    },
  });
}
