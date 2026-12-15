import { supabase } from "@/integrations/supabase/client";

/**
 * Creates the org's Carmen WhatsApp session flow: starts on "כרמן", ends on
 * "סיימנו כרמן". The automations page opens it at its route, the Carmen
 * screen in the embedded editor.
 */
export async function createCarmenFlow(tenantId: string | null) {
  if (!tenantId) {
    throw new Error("No tenant");
  }
  const { data, error } = await supabase
    .from("automations")
    .insert({
      name: "שיחת כרמן ב-WhatsApp",
      description:
        'שיחה אינטראקטיבית עם כרמן ב-WhatsApp - מתחילה במילת "כרמן", מסתיימת ב"סיימנו כרמן"',
      tenant_id: tenantId,
      trigger_type: "whatsapp_message_received",
      action_type: "send_greenapi_message",
      configuration: {
        carmen_session_mode: true,
        trigger_keyword: "כרמן",
        end_keyword: "סיימנו כרמן",
      },
      is_flow: true,
    } as any)
    .select()
    .single();
  if (error) {
    throw error;
  }
  return data;
}
