import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import {
  mergeManusSettings,
  type readGatewayResponse,
} from "../_shared/manus/contracts.ts";

/** Persist status fields without changing the other saved Manus settings. */
export async function persistGatewayStatus(
  integrationId: string,
  status: ReturnType<typeof readGatewayResponse>,
) {
  const supabaseSvc = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );
  const { data: cur } = await supabaseSvc
    .from("tenant_integrations")
    .select("settings")
    .eq("id", integrationId)
    .maybeSingle();
  const merged = mergeManusSettings(cur?.settings, {
    status: status.status,
    phone_number: status.phoneNumber,
  });
  await supabaseSvc
    .from("tenant_integrations")
    .update({ settings: merged })
    .eq("id", integrationId);
}
