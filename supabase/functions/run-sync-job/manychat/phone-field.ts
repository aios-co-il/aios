// The id of the tenant's ManyChat "phone_number" custom field: saved in the
// integration's settings, else looked up once and saved there.
import { manychatHeaders, safeJson } from "../../_shared/manychat/http.ts";

/** The field id, or null when the account has no such field. */
export async function getPhoneNumberFieldId(
  apiKey: string,
  supabase: any,
  tenantId: string,
): Promise<number | null> {
  const { data: integration } = await supabase
    .from("tenant_integrations")
    .select("settings")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "manychat")
    .single();

  const settings = (integration?.settings as Record<string, any>) || {};
  if (settings.phone_number_field_id) {
    return settings.phone_number_field_id;
  }

  const res = await fetch("https://api.manychat.com/fb/page/getCustomFields", {
    headers: manychatHeaders(apiKey),
  });

  const data = await safeJson(res);
  if (data?.status === "success" && Array.isArray(data?.data)) {
    const phoneField = data.data.find(
      (f: any) => f.name?.toLowerCase() === "phone_number",
    );
    if (phoneField?.id) {
      await supabase
        .from("tenant_integrations")
        .update({
          settings: { ...settings, phone_number_field_id: phoneField.id },
        })
        .eq("tenant_id", tenantId)
        .eq("integration_type", "manychat");
      return phoneField.id;
    }
  }
  return null;
}
