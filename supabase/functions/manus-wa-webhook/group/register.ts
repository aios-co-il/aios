import type { ManusPayload } from "../payload/types.ts";
import type { ManusLine } from "../turn/context.ts";
import type { GroupTurn } from "./turn.ts";

/** The group's row under its tenant, registered from this traffic when it has none. */
export async function groupRowId(
  { supabase }: ManusLine,
  payload: ManusPayload,
  { groupTenantId, groupChatId }: GroupTurn,
): Promise<string | null> {
  let wgId: string | null = null;
  const { data: wgRow } = await supabase
    .from("whatsapp_groups")
    .select("id")
    .eq("tenant_id", groupTenantId)
    .eq("group_chat_id", groupChatId)
    .maybeSingle();
  if (wgRow?.id) {
    wgId = wgRow.id;
  } else {
    const groupName = String(
      payload.groupName || payload.chatName || payload.subject || groupChatId,
    );
    const { data: upserted, error: upsertErr } = await supabase
      .from("whatsapp_groups")
      .upsert(
        {
          tenant_id: groupTenantId,
          group_chat_id: groupChatId,
          group_name: groupName.slice(0, 200),
        },
        { onConflict: "tenant_id,group_chat_id" },
      )
      .select("id")
      .maybeSingle();
    if (upsertErr) {
      console.warn(
        "[manus-wa group] whatsapp_groups upsert failed:",
        upsertErr.message,
      );
    } else {
      wgId = upserted?.id || null;
      console.log(
        "[manus-wa group] registered whatsapp_groups from Manus traffic",
        {
          groupChatId,
          groupId: wgId,
        },
      );
    }
  }
  return wgId;
}
