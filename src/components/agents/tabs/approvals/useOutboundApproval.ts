import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import type { Tables } from "@/integrations/supabase/types";
import { supabase } from "@/integrations/supabase/client";
import {
  followUpApprovalRequired,
  outboundApprovalRequired,
  ownClaudeApprovalRequired,
} from "../../../../../supabase/functions/_shared/carmen/approvals/outbound-setting.ts";

/** The org's approval switches, by column. */
type ApprovalSettings = Pick<
  Tables<"tenant_agent_approval_settings">,
  | "outbound_requires_approval"
  | "own_claude_requires_approval"
  | "follow_ups_require_approval"
>;

export type ApprovalSetting = keyof ApprovalSettings;

function settingsKey(tenantId: string | null | undefined) {
  return ["agent-outbound-approval", tenantId];
}

/**
 * The org's approval switches (tenant_agent_approval_settings), each true when
 * its actions wait for approval. RLS lets members read and owners write.
 */
export function useApprovalSettings(tenantId: string | null | undefined) {
  return useQuery({
    queryKey: settingsKey(tenantId),
    queryFn: tenantId
      ? async (): Promise<ApprovalSettings> => {
          const { data, error } = await supabase
            .from("tenant_agent_approval_settings")
            .select(
              "outbound_requires_approval, own_claude_requires_approval, follow_ups_require_approval",
            )
            .eq("tenant_id", tenantId)
            .maybeSingle();
          if (error) {
            throw error;
          }
          return {
            outbound_requires_approval: outboundApprovalRequired(data),
            own_claude_requires_approval: ownClaudeApprovalRequired(data),
            follow_ups_require_approval: followUpApprovalRequired(data),
          };
        }
      : skipToken,
  });
}

/** Saves one switch; a refused write shows its error and leaves the switch as it was. */
export function useSaveApprovalSetting(
  tenantId: string | null | undefined,
  setting: ApprovalSetting,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (required: boolean) => {
      if (!tenantId) {
        throw new Error("לא נבחר ארגון");
      }
      // Only the switch's own column is sent, so the other one stays as it is.
      const change: Partial<ApprovalSettings> = { [setting]: required };
      const { error } = await supabase
        .from("tenant_agent_approval_settings")
        .upsert(
          { tenant_id: tenantId, ...change },
          { onConflict: "tenant_id" },
        );
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      toast.success("ההגדרה נשמרה");
      return queryClient.invalidateQueries({ queryKey: settingsKey(tenantId) });
    },
    onError: (e: Error) => toast.error(`השמירה נכשלה: ${e.message}`),
  });
}
