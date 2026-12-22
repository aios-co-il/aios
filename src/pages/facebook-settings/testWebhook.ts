import { supabase } from "@/integrations/supabase/client";
import { z } from "zod";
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

  const { data, error } = await supabase.functions.invoke<unknown>(
    "test-facebook-lead-webhook",
    {
      body: {
        page_id: settings.page_id,
        form_id: settings.formIds[0],
        tenant_id: tenantId,
      },
    },
  );
  if (error) {
    throw error;
  }
  const parsed = webhookTestResponseSchema.safeParse(data);
  if (!parsed.success) {
    console.error(
      "Invalid Facebook webhook test response",
      parsed.error.issues,
    );
    throw new Error("התקבלה תשובה לא תקינה מבדיקת Webhook");
  }
  return parsed.data;
}

const webhookTestResponseSchema = z.union([
  z.object({ success: z.literal(true), lead_id: z.string().min(1) }),
  z.object({ success: z.literal(false).optional(), error: z.string().min(1) }),
]);
