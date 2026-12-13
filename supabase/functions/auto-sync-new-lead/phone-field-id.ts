import { safeJson } from "../_shared/manychat/http.ts";
import { PHONE_CUSTOM_FIELD_NAME } from "./phone-field-name.ts";

// Get Custom Field ID from ManyChat API
// This is required because findByCustomField needs field_id (numeric), not field_name
export async function getPhoneNumberFieldId(
  apiKey: string,
  supabase: any,
  tenantId: string,
): Promise<number | null> {
  // First, try to get cached field_id from tenant_integrations.settings
  const { data: integration } = await supabase
    .from("tenant_integrations")
    .select("settings")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "manychat")
    .single();

  const settings = integration?.settings || {};
  if (settings.phone_number_field_id) {
    return settings.phone_number_field_id;
  }

  // If not cached, fetch from ManyChat API
  try {
    const res = await fetch(
      "https://api.manychat.com/fb/page/getCustomFields",
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
      },
    );

    const data = await safeJson(res);

    if (data?.status === "success" && Array.isArray(data?.data)) {
      // Find the phone_number field
      const phoneField = data.data.find(
        (field: any) =>
          field.name === PHONE_CUSTOM_FIELD_NAME ||
          field.name?.toLowerCase() === "phone_number",
      );

      if (phoneField?.id) {
        const fieldId = parseInt(phoneField.id, 10);

        // Cache the field_id in tenant_integrations.settings
        await supabase
          .from("tenant_integrations")
          .update({
            settings: { ...settings, phone_number_field_id: fieldId },
          })
          .eq("tenant_id", tenantId)
          .eq("integration_type", "manychat");

        return fieldId;
      }
    }
  } catch (e) {
    console.error("Error fetching custom fields:", e);
  }

  return null;
}
