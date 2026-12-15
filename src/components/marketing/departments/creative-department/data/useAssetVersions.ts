import { skipToken, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { CreativeAssetRow } from "@/components/marketing/departments/creative/types";

/** The selected project's image and data assets, newest first. */
export function useAssetVersions(selectedId: string | null, tenantId: string) {
  const { data: assetVersions = [] } = useQuery({
    queryKey: ["creative-department-assets", selectedId, tenantId],
    queryFn: selectedId
      ? () => loadAssetVersions(selectedId, tenantId)
      : skipToken,
  });
  return assetVersions;
}

/** Image and data assets of one project, newest first. */
async function loadAssetVersions(selectedId: string, tenantId: string) {
  const { data, error } = await supabase
    .from("marketing_assets")
    .select("id,type,url,content,meta,created_at,run_id")
    .eq("tenant_id", tenantId)
    .eq("item_id", selectedId)
    .in("type", ["image", "data"])
    .order("created_at", { ascending: false });
  if (error) {
    throw error;
  }
  return (data ?? []) as Array<CreativeAssetRow>;
}
