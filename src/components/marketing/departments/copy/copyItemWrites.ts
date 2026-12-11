import { type CopyPayload, readCopyPayload } from "../../copyPayload";
import type { CopyItem } from "./types";
import type { Json } from "@/integrations/supabase/types";
import { supabase } from "@/integrations/supabase/client";

/** Merges a patch into the item's payload and saves it as a draft. */
export async function persistCopyPayload(
  item: CopyItem,
  tenantId: string,
  patch: CopyPayload,
): Promise<void> {
  const nextPayload = {
    ...(item.payload ?? {}),
    department: "copy",
    ...patch,
  };
  const { error } = await supabase
    .from("marketing_work_items")
    .update({ payload: readCopyPayload(nextPayload), status: "draft" })
    .eq("id", item.id)
    .eq("tenant_id", tenantId);
  if (error) {
    throw error;
  }
}

/** Records a copy or brief asset on the item's current stage; failures are ignored. */
export async function insertCopyAsset(
  item: CopyItem,
  tenantId: string,
  asset: { type: string; content: string; meta: Json },
): Promise<void> {
  await supabase.from("marketing_assets").insert({
    tenant_id: tenantId,
    item_id: item.id,
    stage_id: item.current_stage_id,
    type: asset.type,
    content: asset.content,
    meta: asset.meta,
  });
}
