import { sb } from "../db.ts";

/** Read, mutate and write back a work item's payload. */
export async function patchPayload(
  itemId: string,
  tenantId: string,
  mutate: (payload: Record<string, unknown>) => Record<string, unknown>,
) {
  const { data, error } = await sb()
    .from("marketing_work_items")
    .select("payload")
    .eq("id", itemId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error || !data) {
    throw new Error(error?.message || "item not found");
  }
  const next = mutate({
    ...((data.payload as Record<string, unknown> | null) ?? {}),
  });
  const { error: updateError } = await sb()
    .from("marketing_work_items")
    .update({ payload: next })
    .eq("id", itemId)
    .eq("tenant_id", tenantId);
  if (updateError) {
    throw updateError;
  }
  return next;
}
