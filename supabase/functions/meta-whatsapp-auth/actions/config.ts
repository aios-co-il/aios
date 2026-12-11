// config: what the browser needs to open Embedded Signup, and whether the org
// already saved a token.
import { reply } from "../respond.ts";
import type { AuthCall } from "../request/auth-call.ts";

/** The app and signup configuration ids, with the saved token's tail. */
export async function configAction(call: AuthCall): Promise<Response> {
  const { appId, configurationId, graphVersion } = call.app;
  if (!appId || !configurationId) {
    return reply({ error: "meta_whatsapp_not_configured" }, 503);
  }
  const { data: storedCredential } = await call.admin
    .from("meta_whatsapp_tenant_credentials")
    .select("api_token_last_4,updated_at")
    .eq("tenant_id", call.tenantId)
    .maybeSingle();
  return reply({
    app_id: appId,
    configuration_id: configurationId,
    graph_version: graphVersion,
    has_saved_token: Boolean(storedCredential),
    saved_token_last_4: storedCredential?.api_token_last_4 ?? null,
    saved_token_updated_at: storedCredential?.updated_at ?? null,
  });
}
