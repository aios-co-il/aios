import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

const MEMORY_QUERIES = ["agent-memory", "carmen-memory-pointers"];

/** Opens a memory to everyone in the organization, or makes it private again. */
export function useShareMemory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, everyone }: { id: string; everyone: boolean }) => {
      const { data, error } = await supabase.rpc("carmen_memory_share", {
        p_memory_id: id,
        p_everyone: everyone,
      });
      if (error) {
        throw error;
      }

      return data;
    },
    onSuccess: (audience) => {
      for (const key of MEMORY_QUERIES) {
        queryClient.invalidateQueries({ queryKey: [key] });
      }
      toast.success(
        audience === "everyone"
          ? "הזיכרון פתוח לכל הארגון"
          : "הזיכרון נסגר לכל הארגון",
      );
    },
    onError: (error: Error) =>
      toast.error("השינוי לא נשמר", { description: error.message }),
  });
}
