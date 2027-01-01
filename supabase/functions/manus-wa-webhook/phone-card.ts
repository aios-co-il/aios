import type { DbClient } from "../_shared/supabase-clients.ts";

/** The client or lead card a private message belongs to. */
export type PhoneCard = { clientId: string | null; leadId: string | null };

/**
 * The org's client whose phone holds one of these digit runs, else its lead. A failed lookup, or
 * a phone on two cards, names no card: the message is stored without one.
 */
export async function phoneCard(
  db: DbClient,
  tenantId: string,
  phones: [string, string],
): Promise<PhoneCard> {
  const match = phones.map((phone) => `phone.ilike.%${phone}%`).join(",");
  const client = await db
    .from("clients")
    .select("id")
    .eq("tenant_id", tenantId)
    .or(match)
    .maybeSingle();
  if (client.error) {
    console.warn("[manus-wa] client lookup failed", client.error.message);
  }
  if (client.data) {
    return { clientId: client.data.id, leadId: null };
  }

  const lead = await db
    .from("leads")
    .select("id")
    .eq("tenant_id", tenantId)
    .or(match)
    .maybeSingle();
  if (lead.error) {
    console.warn("[manus-wa] lead lookup failed", lead.error.message);
  }
  return { clientId: null, leadId: lead.data?.id ?? null };
}
