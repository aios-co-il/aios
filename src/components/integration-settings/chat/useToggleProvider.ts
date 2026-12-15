import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { ChatProviderRows, MaybeId } from "./useChatProviderRows";

const MISSING: Record<string, string> = {
  green_api: "אין חיבור Green API. יש להגדיר חיבור תחילה.",
  manus_wa: "אין חיבור Manus WhatsApp. יש להגדיר חיבור תחילה.",
  meta_whatsapp: "אין חיבור Meta WhatsApp. יש להגדיר חיבור תחילה.",
};

/** Set is_active on one row, scoped to its owner when given. */
async function setActive(id: string, isActive: boolean, ownerId?: string) {
  let query = supabase
    .from("tenant_integrations")
    .update({ is_active: isActive })
    .eq("id", id);
  if (ownerId) {
    query = query.eq("user_id", ownerId);
  }
  const { error } = await query;
  if (error) {
    throw error;
  }
}

/** Turn a personal provider on or off on the user's own row. */
async function togglePersonal(
  row: { id: string } | null | undefined,
  providerId: string,
  userId: MaybeId,
  isActive: boolean,
) {
  if (!userId) {
    throw new Error("User not authenticated");
  }
  if (!row) {
    throw new Error(MISSING[providerId]);
  }
  await setActive(row.id, isActive, userId);
}

/** Turn ManyChat on (after clearing the tenant's ManyChat rows) or off. */
async function toggleManyChat(
  tenantId: string,
  row: { id: string } | null | undefined,
  isActive: boolean,
) {
  if (isActive) {
    await supabase
      .from("tenant_integrations")
      .update({ is_active: false })
      .eq("tenant_id", tenantId)
      .eq("integration_type", "manychat");
  }
  if (row) {
    await setActive(row.id, isActive);
  }
}

/** Switch a chat provider on or off and refresh the provider rows. */
export function useToggleProvider(
  tenantId: MaybeId,
  userId: MaybeId,
  rows: ChatProviderRows,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      providerId,
      isActive,
    }: {
      providerId: string;
      isActive: boolean;
    }) => {
      if (!tenantId) {
        throw new Error("No tenant");
      }
      if (providerId === "green_api" || providerId === "manus_wa") {
        const row = providerId === "green_api" ? rows.greenApi : rows.manusWa;
        return togglePersonal(row, providerId, userId, isActive);
      }
      if (providerId === "meta_whatsapp") {
        if (!rows.metaWhatsApp) {
          throw new Error(MISSING.meta_whatsapp);
        }
        return setActive(rows.metaWhatsApp.id, isActive);
      }
      return toggleManyChat(tenantId, rows.manychat, isActive);
    },
    onSuccess: () => {
      for (const queryKey of [
        ["integration-manychat", tenantId],
        ["integration-green-api", tenantId, userId],
        ["integration-manus-wa", tenantId, userId],
        ["integration-meta-whatsapp", tenantId],
      ]) {
        queryClient.invalidateQueries({ queryKey });
      }
      toast.success("סטטוס חיבור עודכן");
    },
    onError: (error: Error) => {
      console.error("Toggle error:", error);
      toast.error("שגיאה בעדכון סטטוס האינטגרציה");
    },
  });
}
