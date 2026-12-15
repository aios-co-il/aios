// send-meta-whatsapp-message: the tenant and the international phone a send
// goes to, from the body or from the client or lead it names.
import { digitsOnly } from "../../_shared/meta-whatsapp.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { reply } from "../respond.ts";
import type { SendRequest } from "../request/send-request.ts";

export type Contact = { tenantId: string; to: string };

/** The send's tenant and phone, or the answer that refuses it. */
export async function resolveContact(
  db: DbClient,
  body: SendRequest,
): Promise<Contact | Response> {
  let tenantId = typeof body.tenantId === "string" ? body.tenantId : "";
  let phone = typeof body.phoneNumber === "string" ? body.phoneNumber : "";
  const entity = body.clientId
    ? {
        table: "clients" as const,
        id: body.clientId,
        missing: "client_not_found",
      }
    : body.leadId
      ? { table: "leads" as const, id: body.leadId, missing: "lead_not_found" }
      : null;
  if (entity) {
    // tenant-scope: the caller's own view (RLS) unless service role; the row's tenant must match the one supplied
    const { data } = await db
      .from(entity.table)
      .select("tenant_id,phone")
      .eq("id", entity.id)
      .single();
    if (!data?.tenant_id) {
      return reply({ error: entity.missing }, 404);
    }
    if (tenantId && tenantId !== data.tenant_id) {
      return reply({ error: "tenant_entity_mismatch" }, 403);
    }
    tenantId = data.tenant_id;
    phone ||= data.phone ?? "";
  }
  const to = digitsOnly(phone).replace(/^00/, "").replace(/^0/, "972");
  if (!tenantId) {
    return reply({ error: "tenant_not_found" }, 404);
  }
  if (!to) {
    return reply({ error: "phone_number_required" }, 400);
  }
  return { tenantId, to };
}
