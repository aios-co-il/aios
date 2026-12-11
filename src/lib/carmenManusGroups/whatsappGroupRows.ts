import { supabase } from "@/integrations/supabase/client";

/** whatsapp_groups rows the conversation-access list shows. */
export type WhatsappGroupRow = {
  id: string;
  group_name: string;
  group_chat_id: string;
  is_blocked: boolean | null;
};

/** Read every page of a whatsapp_groups query (PostgREST caps a page at 1000 rows). */
export async function fetchWhatsappGroupPages(
  buildQuery: (
    from: number,
    to: number,
  ) => PromiseLike<{
    data: Array<WhatsappGroupRow> | null;
    error: Error | null;
  }>,
): Promise<Array<WhatsappGroupRow>> {
  const pageSize = 1000;
  const rows: Array<WhatsappGroupRow> = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await buildQuery(from, from + pageSize - 1);
    if (error) {
      throw error;
    }
    if (!data?.length) {
      break;
    }
    rows.push(...data);
    if (data.length < pageSize) {
      break;
    }
  }
  return rows;
}

/** Find the tenant's groups by WhatsApp chat id, 200 ids per request. */
export async function fetchGroupsByChatIds(
  tenantId: string,
  chatIds: Array<string>,
): Promise<Map<string, WhatsappGroupRow>> {
  const byChatId = new Map<string, WhatsappGroupRow>();
  if (chatIds.length === 0) {
    return byChatId;
  }

  const chunkSize = 200;
  for (let i = 0; i < chatIds.length; i += chunkSize) {
    const chunk = chatIds.slice(i, i + chunkSize);
    const rows = await fetchWhatsappGroupPages((from, to) =>
      supabase
        .from("whatsapp_groups")
        .select("id, group_name, group_chat_id, is_blocked")
        .eq("tenant_id", tenantId)
        .in("group_chat_id", chunk)
        .order("group_name")
        .range(from, to),
    );
    for (const row of rows) {
      byChatId.set(row.group_chat_id, row);
    }
  }
  return byChatId;
}

/** Fallback before first gateway sync: groups with confirmed manus_wa traffic only. */
export async function fetchManusTrafficGroupIds(
  tenantId: string,
  into: Set<string>,
) {
  const { data: manusMsgs, error: msgErr } = await supabase
    .from("chat_messages")
    .select("group_id")
    .eq("tenant_id", tenantId)
    .eq("provider", "manus_wa")
    .not("group_id", "is", null);
  if (msgErr) {
    throw msgErr;
  }
  for (const row of manusMsgs || []) {
    if (row.group_id) {
      into.add(String(row.group_id));
    }
  }
}
