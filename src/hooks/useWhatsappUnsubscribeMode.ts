import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { requireTenantId } from "@/lib/requireTenantId";
import {
  parseWhatsappUnsubscribeMode,
  WHATSAPP_UNSUBSCRIBE_SETTING_KEY,
  type WhatsappUnsubscribeMode,
} from "../../supabase/functions/_shared/broadcast/unsubscribe-mode.ts";

/** How the organization's WhatsApp mailings offer to unsubscribe. */
export function useWhatsappUnsubscribeMode() {
  const { tenantId, isActiveTenantDbSynced } = useCurrentTenant();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: queryKey(tenantId),
    // Before the database follows a switch of organization, the row is hidden
    // and the read would cache the default.
    queryFn:
      tenantId && isActiveTenantDbSynced
        ? () => fetchMode(tenantId)
        : skipToken,
  });

  // The tenant travels with the save, so switching organizations mid-save
  // cannot write the result into the other organization's cache.
  const save = useMutation({
    mutationFn: ({ tenantId: id, mode }: ModeSave) =>
      saveMode(requireTenantId(id), mode),
    onSuccess: (_data, { tenantId: id, mode }) =>
      queryClient.setQueryData(queryKey(id), mode),
  });

  return {
    mode: query.data ?? "link",
    loaded: query.isSuccess,
    saving: save.isPending,
    setMode: (mode: WhatsappUnsubscribeMode) =>
      save.mutateAsync({ tenantId, mode }),
  };
}

interface ModeSave {
  tenantId: string | null | undefined;
  mode: WhatsappUnsubscribeMode;
}

/** One cache entry per organization. */
function queryKey(tenantId: string | null | undefined) {
  return ["whatsapp-unsubscribe-mode", tenantId] as const;
}

/** Reads the stored mode; an organization that never chose uses the link. */
async function fetchMode(tenantId: string): Promise<WhatsappUnsubscribeMode> {
  const { data, error } = await supabase
    .from("tenant_settings")
    .select("setting_value")
    .eq("tenant_id", tenantId)
    .eq("setting_key", WHATSAPP_UNSUBSCRIBE_SETTING_KEY)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return parseWhatsappUnsubscribeMode(data?.setting_value);
}

/** Stores the organization's mode (owners only, by RLS). */
async function saveMode(tenantId: string, mode: WhatsappUnsubscribeMode) {
  const { error } = await supabase.from("tenant_settings").upsert(
    {
      tenant_id: tenantId,
      setting_key: WHATSAPP_UNSUBSCRIBE_SETTING_KEY,
      setting_value: { mode },
    },
    { onConflict: "tenant_id,setting_key" },
  );
  if (error) {
    throw error;
  }
}
