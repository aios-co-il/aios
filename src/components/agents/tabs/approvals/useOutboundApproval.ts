import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { outboundApprovalRequired } from "../../../../../supabase/functions/_shared/carmen/approvals/outbound-setting.ts";

function settingKey(tenantId: string | null | undefined) {
  return ["agent-outbound-approval", tenantId];
}

/**
 * Whether the org's agent waits for approval before it sends or changes a lead's
 * status (tenant_agent_approval_settings). RLS lets members read and owners write.
 */
export function useOutboundApproval(tenantId: string | null | undefined) {
  return useQuery({
    queryKey: settingKey(tenantId),
    queryFn: tenantId
      ? async () => {
          const { data, error } = await supabase
            .from("tenant_agent_approval_settings")
            .select("outbound_requires_approval")
            .eq("tenant_id", tenantId)
            .maybeSingle();
          if (error) {
            throw error;
          }
          return outboundApprovalRequired(data);
        }
      : skipToken,
  });
}

/** Saves the org's switch; a refused write shows its error and leaves the switch as it was. */
export function useSaveOutboundApproval(tenantId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (required: boolean) => {
      if (!tenantId) {
        throw new Error("לא נבחר ארגון");
      }
      const { error } = await supabase
        .from("tenant_agent_approval_settings")
        .upsert(
          { tenant_id: tenantId, outbound_requires_approval: required },
          { onConflict: "tenant_id" },
        );
      if (error) {
        throw error;
      }
      return required;
    },
    onSuccess: (required) => {
      toast.success(
        required
          ? "מעכשיו שליחות ושינויי סטטוס יחכו לאישור"
          : "מעכשיו הסוכן שולח ומעדכן בלי אישור",
      );
      return queryClient.invalidateQueries({ queryKey: settingKey(tenantId) });
    },
    onError: (e: Error) => toast.error(`השמירה נכשלה: ${e.message}`),
  });
}
