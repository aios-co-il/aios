import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  UNCONNECTED_KIND_LABELS,
  type UnconnectedClient,
} from "./unconnectedTables";
import {
  clientCampaigner,
  type UnconnectedClientMeta,
} from "./usePulseUnconnected";

/** The query key prefix of the org's "mark as fine" rows. */
export const ACKS_KEY = "pulse-connection-acks";

/** Marks a client fine for its current kind, for the whole org. */
export function useAcknowledge(tenantId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (client: UnconnectedClient) => {
      if (!tenantId) {
        throw new Error("No tenant");
      }
      const { error } = await supabase
        .from("pulse_connection_acknowledgements")
        .upsert(
          {
            tenant_id: tenantId,
            client_id: client.clientId,
            kind: client.kind,
          },
          { onConflict: "tenant_id,client_id,kind", ignoreDuplicates: true },
        );
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      toast.success("סומן כתקין");
      queryClient.invalidateQueries({ queryKey: [ACKS_KEY, tenantId] });
    },
    onError: (error) => {
      console.error("[pulse-unconnected] acknowledge failed", error);
      toast.error("שגיאה בסימון");
    },
  });
}

/** Opens a task for the client's campaigner to connect its campaign table. */
export function useCampaignerTask(tenantId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      client,
      meta,
    }: {
      client: UnconnectedClient;
      meta: UnconnectedClientMeta;
    }) => {
      const campaignerId = clientCampaigner(meta)?.campaigner_id;
      if (!tenantId || !meta.agency_id || !campaignerId) {
        throw new Error("No agency or campaigner");
      }
      const label = UNCONNECTED_KIND_LABELS[client.kind];
      const { error } = await supabase.from("tasks").insert({
        tenant_id: tenantId,
        agency_id: meta.agency_id,
        campaigner_id: campaignerId,
        client_id: client.clientId,
        title: `${meta.name}: ${label}`,
        notes: `מבדיקת הדופק: ${client.flag ?? label}. לחבר או להפעיל את טבלת הקמפיינים של הלקוח.`,
        status: "open",
      });
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      toast.success("נוצרה משימה לקמפיינר");
      queryClient.invalidateQueries({ queryKey: ["tasks", tenantId] });
    },
    onError: (error) => {
      console.error("[pulse-unconnected] task failed", error);
      toast.error("שגיאה ביצירת המשימה");
    },
  });
}
