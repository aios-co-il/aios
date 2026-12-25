import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { clientFilterToParam } from "@/components/marketing/clientFilter";
import type { WorkshopListRow } from "@/components/workshop/workshopProjectList";
import { supabase } from "@/integrations/supabase/client";
import { ASSET_BUCKET } from "../../../supabase/functions/_shared/workshop/assets.ts";
import { syncClientAssets } from "../../../supabase/functions/_shared/workshop/client-assets.ts";
import { assignClientErrorMessage } from "../../../supabase/functions/_shared/workshop/departments.ts";

export function useCarmenWorkshopAssign({
  tenantId,
  byClient,
  viewClientId,
  selected,
  updateParams,
}: {
  tenantId: string | undefined;
  byClient: boolean;
  viewClientId: string | null;
  selected: WorkshopListRow | null;
  updateParams: (
    change: (params: URLSearchParams) => void,
    options?: { replace?: boolean },
  ) => void;
}) {
  const queryClient = useQueryClient();

  const assign = useMutation({
    mutationFn: async ({
      itemId,
      clientId,
    }: {
      itemId: string;
      clientId: string | null;
    }) => {
      const { error } = await supabase.rpc("workshop_assign_client", {
        p_item_id: itemId,
        p_client_id: clientId ?? undefined,
      });
      if (error) {
        throw error;
      }
      const synced = await syncClientAssets(
        supabase,
        { tenantId: tenantId ?? "", itemId, clientId },
        (path) =>
          supabase.storage.from(ASSET_BUCKET).getPublicUrl(path).data.publicUrl,
      );
      return { itemId, clientId, synced };
    },
    onError: (error: { message?: string }) =>
      toast.error(assignClientErrorMessage(error)),
    onSuccess: ({ itemId, clientId, synced }) => {
      if (synced.error) {
        toast.error("הפרויקט שויך, אך הנכסים של הלקוח לא נטענו");
      } else if (clientId) {
        toast.success(
          synced.added > 0
            ? `הפרויקט שויך ללקוח, ו-${synced.added} נכסים שלו נוספו ללשונית הנכסים`
            : "הפרויקט שויך ללקוח",
        );
      } else {
        toast.success("השיוך ללקוח הוסר");
      }
      if (!byClient && clientId !== viewClientId) {
        updateParams(
          (params) => {
            params.set("client", clientFilterToParam(clientId) ?? "all");
            params.set("project", itemId);
          },
          { replace: true },
        );
      }
      void queryClient.invalidateQueries({
        queryKey: ["workshop-assets", tenantId, itemId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["carmen-workshop-projects", tenantId],
      });
    },
  });

  function assignClient(clientId: string | null) {
    if (selected && tenantId) {
      assign.mutate({
        itemId: selected.id,
        clientId,
      });
    }
  }

  return { assign, assignClient };
}
