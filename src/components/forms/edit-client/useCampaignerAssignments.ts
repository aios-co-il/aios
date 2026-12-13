import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useClientCampaigners } from "@/components/clients/pilot-card/useClientCampaigners";
import { useTerminology } from "@/hooks/useTerminology";

/** The client's assigned campaigners and the assign/remove/payment actions. */
export function useCampaignerAssignments(
  clientId: string,
  tenantId: string | null,
) {
  const queryClient = useQueryClient();
  const { t } = useTerminology();
  const { data: assignedCampaigners, refetch: refetchAssigned } =
    useClientCampaigners(clientId);

  /** Refreshes the assignments and the finance views that count them. */
  function refreshAfterChange() {
    refetchAssigned();
    queryClient.invalidateQueries({
      queryKey: ["accounting-campaigner-payments", tenantId],
    });
    queryClient.invalidateQueries({
      queryKey: ["finance-summary", tenantId],
    });
  }

  const assignCampaignerMutation = useMutation({
    mutationFn: async (campaignerId: string) => {
      const { data: existing } = await supabase
        .from("client_team")
        .select("id")
        .eq("client_id", clientId)
        .eq("campaigner_id", campaignerId)
        .maybeSingle();

      if (existing) {
        toast.info(`ה${t("role_campaigner")} כבר משויך ללקוח`);
        return;
      }

      const { error } = await supabase.from("client_team").insert({
        client_id: clientId,
        campaigner_id: campaignerId,
      });

      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      toast.success(`ה${t("role_campaigner")} שויך בהצלחה`);
      refreshAfterChange();
    },
    onError: () => {
      toast.error("שגיאה בשיוך הקמפיינר");
    },
  });

  const removeCampaignerMutation = useMutation({
    mutationFn: async (assignmentId: string) => {
      const { error } = await supabase
        .from("client_team")
        .delete()
        .eq("id", assignmentId);

      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      toast.success("הקמפיינר הוסר בהצלחה");
      refreshAfterChange();
    },
    onError: () => {
      toast.error("שגיאה בהסרת הקמפיינר");
    },
  });

  const updateCampaignerPayment = useMutation({
    mutationFn: async ({
      assignmentId,
      payment,
    }: {
      assignmentId: string;
      payment: number;
    }) => {
      const { error } = await supabase
        .from("client_team")
        .update({ campaigner_payment: payment })
        .eq("id", assignmentId);
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      toast.success("עלות הקמפיינר עודכנה");
      refreshAfterChange();
    },
    onError: () => {
      toast.error("שגיאה בעדכון עלות הקמפיינר");
    },
  });

  return {
    assignedCampaigners,
    assignCampaignerMutation,
    removeCampaignerMutation,
    updateCampaignerPayment,
  };
}

export type CampaignerAssignments = ReturnType<typeof useCampaignerAssignments>;
