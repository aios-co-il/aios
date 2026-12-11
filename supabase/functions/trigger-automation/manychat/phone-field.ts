import { manyChatPhoneLast9 } from "./subscriber-lookup.ts";

// Custom field name for phone number in ManyChat (must be created manually in ManyChat)
const PHONE_CUSTOM_FIELD_NAME = "phone_number";

// Get Custom Field ID from ManyChat API (with caching)
export async function getPhoneNumberFieldIdMC(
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

    if (res.ok) {
      const data = await res.json();

      if (data?.status === "success" && Array.isArray(data?.data)) {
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
    }
  } catch (e) {
    console.error("Error fetching custom fields:", e);
  }

  return null;
}

// Set phone_number custom field for a subscriber
export async function setPhoneCustomFieldMC(
  apiKey: string,
  subscriberId: string,
  phoneValue: string,
): Promise<boolean> {
  try {
    const url = "https://api.manychat.com/fb/subscriber/setCustomFieldByName";
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        subscriber_id: subscriberId,
        field_name: PHONE_CUSTOM_FIELD_NAME,
        field_value: phoneValue,
      }),
    });

    const data = await res.json();
    return data?.status === "success";
  } catch (e) {
    return false;
  }
}

export async function ensureManyChatPhoneCustomFieldMC(
  apiKey: string,
  subscriberId: string,
  targetPhone: string,
): Promise<void> {
  const last9 = manyChatPhoneLast9(targetPhone);
  if (!last9) {
    return;
  }
  await setPhoneCustomFieldMC(apiKey, subscriberId, `+972${last9}`);
}
