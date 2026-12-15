import type { DbClient } from "../../../supabase-clients.ts";
import { buildDualCarmenNote, findDualCarmenClaims } from "../dual-carmen.ts";
import { buildGroupRosterNote } from "../group-roster.ts";

/** The dual-Carmen arbitration note and the member roster for a group turn. */
export async function buildGroupNotes(
  supabase: DbClient,
  tenantId: string,
  chatId: string,
): Promise<string> {
  let groupNotes = "";
  const dual = await findDualCarmenClaims(supabase, tenantId, chatId);
  if (dual.others.length > 0) {
    const { data: myTenant } = await supabase
      .from("tenants")
      .select("name")
      .eq("id", tenantId)
      .maybeSingle();
    groupNotes += buildDualCarmenNote(
      myTenant?.name || "הארגון שלך",
      dual.others.map((o) => o.name),
    );
  }
  groupNotes += await buildGroupRosterNote(supabase, tenantId, chatId);
  return groupNotes;
}

/** Keeps the brain on this chat's own session. */
export function isolationNote(chatId: string): string {
  return `\n\n[בידוד שיחה] chat_id=${chatId}. עני רק בהקשר של השיחה הזו (סשן נוכחי). אל תגררי נושאים משיחות פרטיות/קבוצות אחרות או מימים קודמים אלא אם המשתמש ביקש במפורש לזכור.`;
}
