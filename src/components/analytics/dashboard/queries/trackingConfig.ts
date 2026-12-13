import { supabase } from "@/integrations/supabase/client";

/** The client's site tracking config id row, or null without a client. */
export async function trackingConfigFor(clientId: string | undefined) {
  if (!clientId) {
    return null;
  }
  const { data } = await supabase
    .from("site_tracking_configs")
    .select("id")
    .eq("client_id", clientId)
    .single();
  return data;
}
