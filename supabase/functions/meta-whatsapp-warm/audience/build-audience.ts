// A campaign's recipients: one source, without phones already opted in on
// this line.
import type { DbClient } from "../../_shared/supabase-clients.ts";
import {
  addClientsWithPhone,
  addManualPhones,
  addPriorChats,
  type Audience,
  type Recipient,
} from "./audience-sources.ts";
import { normalizePhone } from "./normalize-phone.ts";

export type { Recipient };

/** The recipients `source` gives, minus the line's opt-ins. */
export async function buildAudience(
  admin: DbClient,
  tenantId: string,
  integrationId: string,
  source: string,
  manualPhones: Array<string>,
): Promise<Array<Recipient>> {
  const audience: Audience = new Map();
  if (source === "manual") {
    addManualPhones(audience, manualPhones);
  }
  if (source === "prior_meta_chats") {
    await addPriorChats(admin, audience, tenantId, integrationId);
  }
  if (source === "clients_with_phone") {
    await addClientsWithPhone(admin, audience, tenantId);
  }
  await dropOptedIn(admin, audience, tenantId, integrationId);
  return [...audience.values()];
}

/** Removes phones that already opted in on this line. */
async function dropOptedIn(
  admin: DbClient,
  audience: Audience,
  tenantId: string,
  integrationId: string,
) {
  const phones = [...audience.keys()];
  if (!phones.length) {
    return;
  }
  const { data: opted } = await admin
    .from("wa_warm_opt_ins")
    .select("phone")
    .eq("tenant_id", tenantId)
    .eq("integration_id", integrationId)
    .in("phone", phones);
  for (const row of opted ?? []) {
    const phone = normalizePhone(row.phone);
    if (phone) {
      audience.delete(phone);
    }
  }
}
