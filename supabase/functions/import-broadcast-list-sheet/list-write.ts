// Writing imported members into a broadcast list with the service role, in
// chunks of 500, then recording the sheet as the list's sync source. Every
// step is keyed by the caller's tenant: another tenant's list is not found.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import type { ListMember } from "./members.ts";

/** The sheet the list syncs from. */
export interface SheetSource {
  sheetId: string;
  range: string;
  fieldMap: Record<string, string>;
}

/**
 * Adds the members, marks the list synced, and returns how many were new and
 * the list's total; null when the tenant has no such list.
 */
export async function writeListMembers(
  tenantId: string,
  listId: string,
  members: Array<ListMember>,
  source: SheetSource,
): Promise<{ inserted: number; total: number } | null> {
  const db = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );
  const { data: list, error: listError } = await db
    .from("broadcast_lists")
    .select("id")
    .eq("id", listId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (listError) {
    throw listError;
  }
  if (!list) {
    return null;
  }

  let inserted = 0;
  for (let i = 0; i < members.length; i += 500) {
    const chunk = members.slice(i, i + 500);
    const { data, error } = await db.rpc("broadcast_list_add_members", {
      p_list_id: listId,
      p_rows: chunk,
      p_added_via: "sheet",
    });
    if (error) {
      throw error;
    }
    inserted += Number(data || 0);
  }

  // member_count is maintained by trg_blmembers_count.
  await db
    .from("broadcast_lists")
    .update({
      last_synced_at: new Date().toISOString(),
      last_sync_status: "success",
      source: "google_sheet",
      source_config: source,
    })
    .eq("id", listId)
    .eq("tenant_id", tenantId);
  const { data: listRow } = await db
    .from("broadcast_lists")
    .select("member_count")
    .eq("id", listId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  return { inserted, total: listRow?.member_count ?? 0 };
}
