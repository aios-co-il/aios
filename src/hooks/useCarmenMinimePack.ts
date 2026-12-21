import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "./use-toast";
import { useOptionalTenant } from "@/contexts/TenantContext";
import { carmenCollaborationQueryOptions } from "@/lib/carmenSettingsQueryOptions";
import { useCarmenAgentQuery } from "@/lib/carmenAgentQuery";
import {
  ORG_MINIME_PACK_SETTING_KEY,
  type MinimePackId,
  orgMinimePack,
  personaMinimePack,
} from "../../supabase/functions/_shared/carmen/minime-packs";
import { orgAssistantName } from "../../supabase/functions/_shared/carmen/assistant-name.ts";
import { useActivePersona } from "@/components/carmen/personas/useActivePersona";

const PACK_QUERY_STALE_MS = 5 * 60 * 1000;

export function carmenMinimePackQueryKey(tenantId: string | null | undefined) {
  return ["carmen-minime-pack", tenantId] as const;
}

/**
 * The Mini Me character pack the signed-in user sees: the one their picked
 * character draws with (`personaMinimePack`), else the organization's. The
 * organization's pack (`orgPackId`, `setPackId`) is unset until an owner
 * picks one: לילו when the org's assistant is named לילו, else classic.
 */
export function useCarmenMinimePack() {
  const tenantContext = useOptionalTenant();
  const tenantId = tenantContext?.currentTenantId;
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const agentQuery = useCarmenAgentQuery(tenantId);
  const query = useQuery({
    queryKey: carmenMinimePackQueryKey(tenantId),
    staleTime: PACK_QUERY_STALE_MS,
    ...carmenCollaborationQueryOptions(),
    queryFn: tenantId ? () => fetchPack(tenantId) : skipToken,
  });

  const mutation = useMutation({
    mutationFn: (save: PackSave) =>
      saveCarmenMinimePack(save.tenantId, save.packId),
    onSuccess: (_data, save) => {
      queryClient.setQueryData(carmenMinimePackQueryKey(save.tenantId), {
        pack: save.packId,
      });
      void queryClient.invalidateQueries({
        queryKey: carmenMinimePackQueryKey(save.tenantId),
      });
      void queryClient.invalidateQueries({
        queryKey: ["carmen-skins-options", save.tenantId],
      });
    },
    onError: (error) => {
      console.error("Saving Mini Me pack failed", error);
      toast({
        title: "שמירת חבילת הדמויות נכשלה",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const persona = useActivePersona();
  const orgPackId = orgMinimePack(
    query.data,
    agentQuery.data ? orgAssistantName(agentQuery.data) : null,
  );
  return {
    packId: personaMinimePack(persona?.builtinKey) ?? orgPackId,
    orgPackId,
    setPackId: (next: MinimePackId) =>
      mutation.mutate({ tenantId, packId: next }),
    saving: mutation.isPending,
  };
}

interface PackSave {
  tenantId: string | null | undefined;
  packId: MinimePackId;
}

/** The stored setting value, or null when the owner never picked a pack. */
async function fetchPack(tenantId: string): Promise<unknown> {
  const { data, error } = await supabase
    .from("tenant_settings")
    .select("setting_value")
    .eq("tenant_id", tenantId)
    .eq("setting_key", ORG_MINIME_PACK_SETTING_KEY)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data?.setting_value ?? null;
}

/** Persists the org Mini Me pack; owners upsert classic instead of deleting (no DELETE RLS). */
export async function saveCarmenMinimePack(
  tenantId: string | null | undefined,
  packId: MinimePackId,
) {
  if (!tenantId) {
    throw new Error("No organization selected");
  }
  const { data, error } = await supabase
    .from("tenant_settings")
    .upsert(
      {
        tenant_id: tenantId,
        setting_key: ORG_MINIME_PACK_SETTING_KEY,
        setting_value: { pack: packId },
      },
      { onConflict: "tenant_id,setting_key" },
    )
    .select("tenant_id")
    .maybeSingle();
  if (error) {
    throw error;
  }
  if (!data) {
    throw new Error("שמירת חבילת הדמויות לא עדכנה שום רשומה");
  }
}
