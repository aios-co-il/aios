import { skipToken, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useCarmenWorkshopViewClient({
  tenantId,
  viewClientId,
}: {
  tenantId: string | undefined;
  viewClientId: string | null;
}) {
  const viewClient = useQuery({
    queryKey: ["carmen-workshop-client", tenantId, viewClientId],
    queryFn:
      tenantId && viewClientId
        ? async () => {
            const { data } = await supabase
              .from("clients")
              .select("name")
              .eq("id", viewClientId)
              .eq("tenant_id", tenantId)
              .eq("status", "active")
              .maybeSingle();
            return (data?.name as string | undefined) ?? null;
          }
        : skipToken,
  });
  const viewClientName = viewClientId ? (viewClient.data ?? null) : null;
  const contextClientId = viewClient.data === null ? null : viewClientId;

  return { contextClientId, viewClientName };
}
