import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

/** One of the signed-in user's own live Claude connections in the org. */
export type MyClaudeConnection = {
  link_id: string;
  /** The WhatsApp line it answers on; null for every line of the org. */
  integration_id: string | null;
  wake_word: string;
};

/** The signed-in user's own connections; the saved URL and token are never returned. */
export function useMyClaudeConnections(tenantId: string) {
  return useQuery({
    queryKey: ["tenant-claude-settings", tenantId, "mine"],
    queryFn: async (): Promise<Array<MyClaudeConnection>> => {
      const { data, error } = await supabase.rpc(
        "tenant_claude_my_connections",
        { p_tenant_id: tenantId },
      );
      if (error) {
        throw error;
      }
      return data;
    },
  });
}

/** Moves a saved connection to another line (null: every line), with its saved URL and token. */
export function useMoveClaudeConnection(tenantId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (move: { linkId: string; lineId: string | null }) => {
      const { error } = await supabase.rpc("tenant_claude_link_move", {
        p_tenant_id: tenantId,
        p_link_id: move.linkId,
        p_integration_id: move.lineId ?? undefined,
      });
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      toast.success("החיבור עבר לקו שנבחר");
      return queryClient.invalidateQueries({
        queryKey: ["tenant-claude-settings", tenantId],
      });
    },
    onError: (e: Error) => toast.error(`ההעברה נכשלה: ${e.message}`),
  });
}
