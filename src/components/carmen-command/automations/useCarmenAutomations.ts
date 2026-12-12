import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { loadCarmenAutomations } from "./loadCarmenAutomations";

/**
 * The tenant's Carmen automations, the active switch, and creating a new
 * Carmen flow (`onCreated` gets its id so the editor can open it).
 */
export function useCarmenAutomations(
  tenantId: string | null,
  onCreated: (id: string) => void,
) {
  const queryClient = useQueryClient();
  const automationsQuery = useQuery({
    queryKey: ["carmen-automations", tenantId],
    queryFn: () => loadCarmenAutomations(tenantId),
    enabled: !!tenantId,
  });

  /** Refresh this list and the Automations page list. */
  function invalidateLists() {
    queryClient.invalidateQueries({
      queryKey: ["carmen-automations", tenantId],
    });
    queryClient.invalidateQueries({ queryKey: ["automations", tenantId] });
  }

  // Same update as the Automations page toggle (scoped to the active tenant).
  const toggleActive = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      setActive(tenantId, id, active),
    onSuccess: (_, { active }) => {
      invalidateLists();
      toast.success(active ? "האוטומציה הופעלה" : "האוטומציה הושהתה");
    },
    onError: (err: Error) => {
      toast.error("שגיאה בעדכון האוטומציה", { description: err?.message });
    },
  });

  const createFlow = useMutation({
    mutationFn: () => createCarmenFlow(tenantId),
    onSuccess: (data) => {
      invalidateLists();
      toast.success("נוצרה אוטומציית כרמן", {
        description:
          'בחרו בטריגר "שיחת כרמן ב-WhatsApp", הגדירו מילות הפעלה וחיבור, ושמרו.',
      });
      onCreated(data.id);
    },
    onError: (err: Error) => {
      toast.error("שגיאה ביצירת האוטומציה", { description: err?.message });
    },
  });

  return { automationsQuery, toggleActive, createFlow, invalidateLists };
}

/** Switch one of the tenant's automations on or off. */
async function setActive(tenantId: string | null, id: string, active: boolean) {
  if (!tenantId) {
    throw new Error("Missing tenant");
  }
  const { error } = await supabase
    .from("automations")
    .update({ active })
    .eq("id", id)
    .eq("tenant_id", tenantId);
  if (error) {
    throw error;
  }
}

/**
 * Mirrors createCarmenFlowMutation in src/pages/Automations.tsx — the flow is
 * then opened in the embedded editor instead of navigating to its route.
 */
async function createCarmenFlow(tenantId: string | null) {
  if (!tenantId) {
    throw new Error("No tenant");
  }
  const { data, error } = await supabase
    .from("automations")
    .insert({
      name: "שיחת כרמן ב-WhatsApp",
      description:
        'שיחה אינטראקטיבית עם כרמן ב-WhatsApp - מתחילה במילת "כרמן", מסתיימת ב"סיימנו כרמן"',
      tenant_id: tenantId,
      trigger_type: "whatsapp_message_received",
      action_type: "send_greenapi_message",
      configuration: {
        carmen_session_mode: true,
        trigger_keyword: "כרמן",
        end_keyword: "סיימנו כרמן",
      },
      is_flow: true,
    } as any)
    .select()
    .single();
  if (error) {
    throw error;
  }
  return data;
}
