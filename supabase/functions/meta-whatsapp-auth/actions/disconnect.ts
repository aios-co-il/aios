// disconnect: removes a Meta WhatsApp line; only its owner or a super admin.
import { reply } from "../respond.ts";
import { textField, type AuthCall } from "../request/auth-call.ts";

/** Deletes the org's line. */
export async function disconnectAction(call: AuthCall): Promise<Response> {
  const { admin, tenantId } = call;
  const integrationId = textField(call.body, "integration_id");
  if (!integrationId) {
    return reply({ error: "integration_id_required" }, 400);
  }
  const { data: integration } = await admin
    .from("tenant_integrations")
    .select("id,user_id")
    .eq("id", integrationId)
    .eq("tenant_id", tenantId)
    .eq("integration_type", "meta_whatsapp")
    .maybeSingle();
  if (
    !integration ||
    (integration.user_id !== call.user.id && !call.superAdmin)
  ) {
    return reply({ error: "forbidden" }, 403);
  }
  const { error } = await admin
    .from("tenant_integrations")
    .delete()
    .eq("id", integrationId);
  if (error) {
    throw error;
  }
  return reply({ success: true });
}
