import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "./use-toast";
import { useOptionalTenant } from "@/contexts/TenantContext";
import {
  CLASSIC_MINIME_PACK,
  ORG_MINIME_PACK_SETTING_KEY,
  type MinimePackId,
  parseOrgMinimePack,
} from "../../supabase/functions/_shared/carmen/minime-packs";

/**
 * The organization's global Mini Me character pack. Unset means the classic
 * built-in WebP renders; choosing לילו does not change persona or main character.
 */
export function useCarmenMinimePack() {
  const tenantContext = useOptionalTenant();
  const tenantId = tenantContext?.currentTenantId;
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const query = useQuery({
    queryKey: packQueryKey(tenantId),
    staleTime: 30 * 60 * 1000,
    queryFn: tenantId ? () => fetchPack(tenantId) : skipToken,
  });

  const mutation = useMutation({
    mutationFn: (save: PackSave) => savePack(save.tenantId, save.packId),
    onSuccess: (_data, save) =>
      queryClient.setQueryData(packQueryKey(save.tenantId), save.packId),
    onError: (error) => {
      console.error("Saving Mini Me pack failed", error);
      toast({
        title: "שמירת חבילת הדמויות נכשלה",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const packId = query.data ?? CLASSIC_MINIME_PACK;
  return {
    packId,
    setPackId: (next: MinimePackId) =>
      mutation.mutate({ tenantId, packId: next }),
    saving: mutation.isPending,
  };
}

interface PackSave {
  tenantId: string | null | undefined;
  packId: MinimePackId;
}

function packQueryKey(tenantId: string | null | undefined) {
  return ["carmen-minime-pack", tenantId];
}

async function fetchPack(tenantId: string): Promise<MinimePackId> {
  const { data, error } = await supabase
    .from("tenant_settings")
    .select("setting_value")
    .eq("tenant_id", tenantId)
    .eq("setting_key", ORG_MINIME_PACK_SETTING_KEY)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return parseOrgMinimePack(data?.setting_value);
}

async function savePack(
  tenantId: string | null | undefined,
  packId: MinimePackId,
) {
  if (!tenantId) {
    throw new Error("No organization selected");
  }
  if (packId === CLASSIC_MINIME_PACK) {
    const { error } = await supabase
      .from("tenant_settings")
      .delete()
      .eq("tenant_id", tenantId)
      .eq("setting_key", ORG_MINIME_PACK_SETTING_KEY);
    if (error) {
      throw error;
    }
    return;
  }
  const { error } = await supabase.from("tenant_settings").upsert(
    {
      tenant_id: tenantId,
      setting_key: ORG_MINIME_PACK_SETTING_KEY,
      setting_value: { pack: packId },
    },
    { onConflict: "tenant_id,setting_key" },
  );
  if (error) {
    throw error;
  }
}
