import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { VISIBILITY_LABELS, type Visibility } from "./visibilityOptions";

/** The connection's stored visibility and the mutation that changes it. */
export function useIntegrationVisibility({
  integrationId,
  tenantId,
  onShared,
}: {
  integrationId: string;
  tenantId: string;
  onShared: () => void;
}) {
  const queryClient = useQueryClient();

  const { data: integration, isLoading } = useQuery({
    queryKey: ["integration-visibility", integrationId, tenantId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tenant_integrations")
        .select("id, connection_visibility")
        .eq("id", integrationId)
        .single();
      if (error) {
        throw error;
      }
      return data;
    },
    enabled: !!integrationId,
  });

  const currentVisibility: Visibility =
    (integration?.connection_visibility as Visibility) || "private";

  const updateVisibility = useMutation({
    mutationFn: async (visibility: Visibility) => {
      const { error } = await supabase
        .from("tenant_integrations")
        .update({ connection_visibility: visibility })
        .eq("id", integrationId);
      if (error) {
        throw error;
      }
    },
    onSuccess: (_, visibility) => {
      queryClient.invalidateQueries({
        queryKey: ["integration-visibility", integrationId, tenantId],
      });
      queryClient.invalidateQueries({
        queryKey: ["user-integrations", tenantId],
      });
      toast.success(`נראות החיבור עודכנה ל: ${VISIBILITY_LABELS[visibility]}`);
      // If switching to 'shared', open the permissions dialog immediately
      if (visibility === "shared") {
        onShared();
      }
    },
    onError: (error: Error) => {
      toast.error("שגיאה בעדכון נראות: " + error.message);
    },
  });

  return { isLoading, currentVisibility, updateVisibility };
}
