// Writing imported members into a broadcast list with the service role, in
// chunks of 500, then recording the sheet as the list's sync source.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import type { ListMember } from "./members.ts";

/** The sheet the list syncs from. */
export interface SheetSource {
  sheetId: string;
  range: string;
  fieldMap: Record<string, string>;
}

/** Adds the members, marks the list synced, and returns how many were new and the list's total. */
export async function writeListMembers(
  listId: string,
  members: Array<ListMember>,
  source: SheetSource,
): Promise<{ inserted: number; total: number }> {
  const db = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );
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
    .eq("id", listId);
  const { data: listRow } = await db
    .from("broadcast_lists")
    .select("member_count")
    .eq("id", listId)
    .maybeSingle();
  return { inserted, total: listRow?.member_count ?? 0 };
}
