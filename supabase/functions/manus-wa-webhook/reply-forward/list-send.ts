import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { Reply } from "./find-send.ts";
import { phoneForms } from "./phone-forms.ts";

/** When a list send from this line reached the phone, or null when it did not. */
export async function listSentAt(
  db: DbClient,
  reply: Reply,
  broadcastId: string,
): Promise<string | null> {
  const { data, error } = await db
    .from("broadcast_recipients")
    .select("sent_at, broadcasts!inner(integration_id)")
    .eq("tenant_id", reply.tenantId)
    .eq("broadcast_id", broadcastId)
    .eq("broadcasts.integration_id", reply.integrationId)
    .in("phone", phoneForms(reply.phone))
    .not("sent_at", "is", null)
    .limit(1)
    .maybeSingle();
  if (error) {
    throw new Error(`list recipients: ${error.message}`);
  }
  return data?.sent_at ?? null;
}
