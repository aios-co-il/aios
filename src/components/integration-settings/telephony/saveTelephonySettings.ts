import { supabase } from "@/integrations/supabase/client";

export interface TelephonyForm {
  personalPhone: string;
  virtualNumber: string;
  autoRecord: boolean;
  apiKey: string;
}

/** Upsert the user's telephony row, then the tenant's Paycall key if one was typed. */
export async function saveTelephonySettings(
  tenantId: string | null | undefined,
  userId: string | null | undefined,
  form: TelephonyForm,
) {
  if (!tenantId || !userId) {
    throw new Error("Missing context");
  }

  const { error: settingsError } = await supabase
    .from("telephony_settings")
    .upsert(
      {
        tenant_id: tenantId,
        user_id: userId,
        personal_phone: form.personalPhone || null,
        virtual_number: form.virtualNumber || null,
        auto_record: form.autoRecord,
        provider: "paycall",
      },
      { onConflict: "tenant_id,user_id" },
    );
  if (settingsError) {
    throw settingsError;
  }

  if (form.apiKey.trim()) {
    const { error: integrationError } = await supabase
      .from("tenant_integrations")
      .upsert(
        {
          tenant_id: tenantId,
          integration_type: "paycall",
          is_active: true,
          settings: { api_key: form.apiKey },
        },
        { onConflict: "tenant_id,integration_type" },
      );
    if (integrationError) {
      throw integrationError;
    }
  }
}
