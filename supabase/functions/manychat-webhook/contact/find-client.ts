// The client a ManyChat subscriber belongs to: by subscriber id, else by
// phone (linking the subscriber to that client, or to a lead of that phone).
import type { Tables } from "../../_shared/database.types.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { phoneVariations } from "./phone-variations.ts";

/** A ManyChat subscriber as the payload carries it. */
export type Subscriber = {
  id: string;
  phone?: string;
  whatsapp_phone?: string;
  full_contact?: { whatsapp_phone?: string };
};

export type FoundClient = Pick<
  Tables<"clients">,
  "id" | "tenant_id" | "name" | "phone"
>;

const CLIENT_COLUMNS = "id, tenant_id, name, phone";

/** The subscriber's client, or null (a lead found by phone is only linked). */
export async function findClient(
  admin: DbClient,
  subscriber: Subscriber,
  payloadPhone: string | undefined,
): Promise<FoundClient | null> {
  // tenant-scope: the webhook names no tenant; scoping it to the ManyChat line's tenant is a separate fix.
  const { data: known } = await admin
    .from("clients")
    .select(CLIENT_COLUMNS)
    .eq("manychat_subscriber_id", subscriber.id)
    .maybeSingle();
  if (known) {
    return known;
  }
  const phone =
    subscriber.full_contact?.whatsapp_phone ||
    subscriber.whatsapp_phone ||
    subscriber.phone ||
    payloadPhone;
  if (!phone) {
    console.warn("⚠️ No phone number found in payload");
    return null;
  }
  const phoneQuery = phoneVariations(phone)
    .map((p) => `phone.eq.${p}`)
    .join(",");
  // tenant-scope: as above, a phone match across tenants until the separate fix.
  const { data: byPhone } = await admin
    .from("clients")
    .select(CLIENT_COLUMNS)
    .or(phoneQuery)
    .is("manychat_subscriber_id", null)
    .limit(1)
    .maybeSingle();
  if (byPhone) {
    await linkSubscriber(admin, "clients", byPhone.id, subscriber.id);
    return byPhone;
  }
  const { data: lead } = await admin
    .from("leads")
    .select("id, tenant_id, company_name, phone")
    .or(phoneQuery)
    .is("manychat_subscriber_id", null)
    .limit(1)
    .maybeSingle();
  if (lead) {
    await linkSubscriber(admin, "leads", lead.id, subscriber.id);
  }
  return null;
}

/** Stores the subscriber id on the row; a failure is only logged. */
async function linkSubscriber(
  admin: DbClient,
  table: "clients" | "leads",
  id: string,
  subscriberId: string,
): Promise<void> {
  const { error } = await admin
    .from(table)
    .update({ manychat_subscriber_id: subscriberId })
    .eq("id", id);
  if (error) {
    const kind = table === "clients" ? "client" : "lead";
    console.error(`❌ Error updating ${kind} subscriber_id:`, error);
  }
}
