// Saves a connected number as the org's meta_whatsapp line with its token,
// refusing a number another org already connected.
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { Json } from "../../_shared/database.types.ts";
import type { MetaPhone } from "../graph/phone-numbers.ts";

export type LineOwner = { tenantId: string; userId: string; token: string };

/** Inserts or updates the number's line and stores its token; the line id. */
export async function saveLine(
  admin: DbClient,
  owner: LineOwner,
  phone: MetaPhone,
  settings: Json,
): Promise<string> {
  // tenant-scope: a number may be connected to one org only; checked below.
  const { data: existing } = await admin
    .from("tenant_integrations")
    .select("id,tenant_id")
    .eq("integration_type", "meta_whatsapp")
    .filter("settings->>phone_number_id", "eq", String(phone.id))
    .maybeSingle();
  if (existing && existing.tenant_id !== owner.tenantId) {
    throw new Error(
      "This WhatsApp number is already connected to another AIOS organization",
    );
  }
  const payload = {
    tenant_id: owner.tenantId,
    user_id: owner.userId,
    integration_type: "meta_whatsapp",
    api_key: null,
    api_token_last_4: owner.token.slice(-4),
    instance_id: String(phone.id),
    display_name:
      phone.verified_name || phone.display_phone_number || "Meta WhatsApp",
    connection_visibility: "org",
    is_active: true,
    settings,
  };
  const query = existing
    ? admin.from("tenant_integrations").update(payload).eq("id", existing.id)
    : admin.from("tenant_integrations").insert(payload);
  const { data: saved, error: saveError } = await query.select("id").single();
  if (saveError) {
    throw saveError;
  }
  const { error: tokenError } = await admin
    .from("meta_whatsapp_tokens")
    .upsert({
      integration_id: saved.id,
      access_token: owner.token,
      updated_at: new Date().toISOString(),
    });
  if (tokenError) {
    // A line saved without its token cannot send; remove a new one.
    if (!existing) {
      await admin.from("tenant_integrations").delete().eq("id", saved.id);
    }
    throw tokenError;
  }
  return saved.id;
}
