import { supabase } from "@/integrations/supabase/client";
import { readFacebookDisplaySettings } from "./settings";

/** Test the selected page only when its saved identity can be sent explicitly. */
export async function testFacebookWebhook(
  value: unknown,
  tenantId: string | undefined,
) {
  const settings = readFacebookDisplaySettings(value);
  if (!tenantId || !settings.page_id?.trim()) {
    throw new Error("יש לבחור עמוד Facebook מחובר לפני בדיקת Webhook");
  }

  const { data, error } = await supabase.functions.invoke<{
    success?: boolean;
    lead_id?: string;
    error?: string;
  }>("test-facebook-lead-webhook", {
    body: {
      page_id: settings.page_id,
      form_id: settings.formIds[0],
      tenant_id: tenantId,
    },
  });
  if (error) {
    throw error;
  }
  return data;
}
