import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { TENANT_INTEGRATION_PUBLIC_COLUMNS } from "@/lib/tenantIntegrationsClient";

/** The fields of the Sumit integration row the settings page writes. */
export type SumitSettingsUpdate = {
  api_key?: string | null;
  company_id?: string | null;
  is_active?: boolean;
  auto_sync_enabled?: boolean;
};

/** The tenant's Sumit integration row and the mutation that creates or updates it. */
export function useSumitIntegration(tenantId: string | null | undefined) {
  const queryClient = useQueryClient();

  const { data: integration, isLoading } = useQuery({
    queryKey: ["tenant-integration", tenantId, "sumit"],
    queryFn: tenantId ? () => fetchSumitIntegration(tenantId) : skipToken,
  });

  const updateIntegration = useMutation({
    mutationFn: (data: SumitSettingsUpdate) => {
      if (!tenantId) {
        throw new Error("No tenant selected");
      }
      return saveSumitIntegration(tenantId, integration, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["tenant-integration", tenantId],
      });
      toast.success("הגדרות האינטגרציה עודכנו בהצלחה");
    },
    onError: (error) => {
      console.error("Error updating integration:", error);
      toast.error("שגיאה בעדכון הגדרות האינטגרציה");
    },
  });

  return { integration, isLoading, updateIntegration };
}

/** The tenant's single `sumit` row in `tenant_integrations`, if any. */
async function fetchSumitIntegration(tenantId: string) {
  const { data, error } = await supabase
    .from("tenant_integrations")
    .select(TENANT_INTEGRATION_PUBLIC_COLUMNS)
    .eq("tenant_id", tenantId)
    .eq("integration_type", "sumit")
    .maybeSingle();

  if (error) {
    throw error;
  }
  return data;
}

/** Updates the existing row, or inserts the tenant's first Sumit row. */
async function saveSumitIntegration(
  tenantId: string,
  integration:
    Awaited<ReturnType<typeof fetchSumitIntegration>> | null | undefined,
  data: SumitSettingsUpdate,
) {
  if (integration) {
    const { error } = await supabase
      .from("tenant_integrations")
      .update({
        ...data,
        updated_at: new Date().toISOString(),
      })
      .eq("id", integration.id);

    if (error) {
      throw error;
    }
    return;
  }

  const { error } = await supabase.from("tenant_integrations").insert({
    tenant_id: tenantId,
    integration_type: "sumit",
    ...data,
  });

  if (error) {
    throw error;
  }
}
