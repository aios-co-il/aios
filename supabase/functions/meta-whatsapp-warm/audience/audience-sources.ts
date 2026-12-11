// Where a campaign's recipients come from: a pasted list, the people who wrote
// to the line, or the org's active clients. Each adds phones it has not seen.
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { normalizePhone } from "./normalize-phone.ts";

export type Recipient = {
  phone: string;
  contact_name: string | null;
  entity_type: string;
  entity_id: string | null;
};

export type Audience = Map<string, Recipient>;

/** Pasted numbers, at least 10 digits once normalized. */
export function addManualPhones(
  audience: Audience,
  manualPhones: Array<string>,
) {
  for (const raw of manualPhones) {
    const phone = normalizePhone(raw);
    if (!phone || phone.length < 10) {
      continue;
    }
    audience.set(phone, {
      phone,
      contact_name: null,
      entity_type: "manual",
      entity_id: null,
    });
  }
}

/** The senders of the line's latest 2,000 messages, newest name first. */
export async function addPriorChats(
  admin: DbClient,
  audience: Audience,
  tenantId: string,
  integrationId: string,
) {
  const { data: msgs } = await admin
    .from("chat_messages")
    .select("sender_phone, sender_name, client_id, lead_id, direction")
    .eq("tenant_id", tenantId)
    .eq("provider", "meta_whatsapp")
    .eq("integration_id", integrationId)
    .order("created_at", { ascending: false })
    .limit(2000);
  for (const row of msgs ?? []) {
    const phone = normalizePhone(row.sender_phone);
    if (!phone || audience.has(phone)) {
      continue;
    }
    audience.set(phone, {
      phone,
      contact_name: row.sender_name ?? null,
      entity_type: row.client_id ? "client" : row.lead_id ? "lead" : "chat",
      entity_id: row.client_id || row.lead_id || null,
    });
  }
}

/** Active and onboarding clients that have a phone. */
export async function addClientsWithPhone(
  admin: DbClient,
  audience: Audience,
  tenantId: string,
) {
  const { data: clients } = await admin
    .from("clients")
    .select("id, name, phone, status")
    .eq("tenant_id", tenantId)
    .in("status", ["active", "onboarding"])
    .not("phone", "is", null)
    .limit(2000);
  for (const row of clients ?? []) {
    const phone = normalizePhone(row.phone);
    if (!phone || audience.has(phone)) {
      continue;
    }
    audience.set(phone, {
      phone,
      contact_name: row.name ?? null,
      entity_type: "client",
      entity_id: row.id,
    });
  }
}
