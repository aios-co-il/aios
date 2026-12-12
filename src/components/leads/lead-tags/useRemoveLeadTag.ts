import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { applyLeadTagChange, restoreLeadTagCaches } from "../leadTagCache";
import {
  cancelLeadTagQueries,
  invalidateLeadTagQueries,
} from "./leadTagQueries";

/** Removes one tag from the lead, optimistically in every tag cache. */
export function useRemoveLeadTag(
  tenantId: string | null | undefined,
  leadId: string,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (tagId: string) => {
      const { error } = await supabase
        .from("chat_contact_tags")
        .delete()
        .eq("tag_id", tagId)
        .eq("lead_id", leadId);
      if (error) {
        throw error;
      }
    },
    onMutate: async (tagId) => {
      await cancelLeadTagQueries(queryClient, leadId, tenantId);
      return applyLeadTagChange(queryClient, {
        tenantId,
        leadId,
        tagId,
        assign: false,
      });
    },
    onError: (err, _tagId, snapshot) => {
      if (snapshot) {
        restoreLeadTagCaches(queryClient, snapshot);
      }
      console.error("[LeadTagBadgesEditable] tag removal failed", err);
      toast.error("שגיאה בהסרת התגית");
    },
    onSettled: () => invalidateLeadTagQueries(queryClient, leadId, tenantId),
  });
}
