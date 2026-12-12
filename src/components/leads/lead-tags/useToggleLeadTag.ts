import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { applyLeadTagChange, restoreLeadTagCaches } from "../leadTagCache";
import {
  cancelLeadTagQueries,
  invalidateLeadTagQueries,
} from "./leadTagQueries";

/** Adds or removes one tag on the lead, optimistically in every tag cache. */
export function useToggleLeadTag(
  tenantId: string | null | undefined,
  leadId: string,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      tagId,
      isAssigned,
    }: {
      tagId: string;
      isAssigned: boolean;
    }) => {
      // getSession reads the local session; getUser would add an auth round trip per click.
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user || !tenantId) {
        throw new Error("No user or tenant");
      }

      if (isAssigned) {
        const { error } = await supabase
          .from("chat_contact_tags")
          .delete()
          .eq("tag_id", tagId)
          .eq("lead_id", leadId);

        if (error) {
          throw error;
        }
      } else {
        const { error } = await supabase.from("chat_contact_tags").insert({
          tag_id: tagId,
          user_id: user.id,
          tenant_id: tenantId,
          lead_id: leadId,
        });

        if (error) {
          throw error;
        }
      }
    },
    onMutate: async ({ tagId, isAssigned }) => {
      await cancelLeadTagQueries(queryClient, leadId, tenantId);
      return applyLeadTagChange(queryClient, {
        tenantId,
        leadId,
        tagId,
        assign: !isAssigned,
      });
    },
    onError: (err, _variables, snapshot) => {
      if (snapshot) {
        restoreLeadTagCaches(queryClient, snapshot);
      }
      console.error("[LeadTagSelector] tag toggle failed", err);
      toast.error("שגיאה בעדכון התגיות");
    },
    onSettled: () => invalidateLeadTagQueries(queryClient, leadId, tenantId),
  });
}
