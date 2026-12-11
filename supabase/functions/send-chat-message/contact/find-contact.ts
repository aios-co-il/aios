// The client or lead the message goes to, read as the caller (RLS applies),
// with its tenant and ManyChat subscriber.
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { reply } from "../respond.ts";
import type { SendRequest } from "../request/send-request.ts";

export type Contact = {
  id: string;
  name: string | null;
  manychat_subscriber_id: string | null;
  tenant_id: string | null;
};

/** The contact, or the 404 answer when the caller cannot read it. */
export async function findContact(
  db: DbClient,
  request: SendRequest,
): Promise<Contact | Response> {
  if (request.clientId) {
    const { data, error } = await db
      .from("clients")
      .select("id, name, manychat_subscriber_id, tenant_id, agency_id")
      .eq("id", String(request.clientId))
      .single();
    if (error || !data) {
      console.error("Client fetch error:", error);
      return reply({ error: "Client not found" }, 404);
    }
    return data;
  }
  const { data, error } = await db
    .from("leads")
    .select(
      "id, name:company_name, manychat_subscriber_id, tenant_id, agency_id",
    )
    .eq("id", String(request.leadId))
    .single();
  if (error || !data) {
    console.error("Lead fetch error:", error);
    return reply({ error: "Lead not found" }, 404);
  }
  return data;
}
