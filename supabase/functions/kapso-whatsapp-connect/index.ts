// kapso-whatsapp-connect: connects an organization's official WhatsApp
// number through Kapso. See handler.ts.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { KapsoConnectDeps } from "./contract.ts";
import { handleKapsoConnect } from "./handler.ts";
import { kapsoPlatform } from "./platform.ts";

Deno.serve((request) => handleKapsoConnect(request, liveDeps()));

/** The deployed function's dependencies, from its env. */
function liveDeps(): KapsoConnectDeps {
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const apiKey = Deno.env.get("KAPSO_API_KEY") ?? "";
  const webhookSecret = Deno.env.get("KAPSO_WEBHOOK_SECRET") ?? "";
  return {
    admin: createClient(
      supabaseUrl,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false, autoRefreshToken: false } },
    ),
    platform: apiKey && webhookSecret ? kapsoPlatform(apiKey) : null,
    webhookSecret,
    supabaseUrl,
    appUrl: Deno.env.get("APP_URL") ?? null,
  };
}
