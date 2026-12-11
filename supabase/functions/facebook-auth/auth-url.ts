import { buildFacebookAuthorizeUrl } from "./authorize-url.ts";
import {
  centralCallbackUrl,
  facebookCredentials,
  jsonResponse,
} from "./context.ts";
import type { ActionContext } from "./handler.ts";

/** The Facebook Login URL, after storing a one-time state for the tenant. */
export async function getAuthUrl({
  req,
  supabase,
  supabaseUrl,
}: ActionContext): Promise<Response> {
  const { tenant_id, integration_type, redirect_uri, user_id } =
    await req.json();

  const credentials = facebookCredentials();
  if (!credentials) {
    return jsonResponse(
      {
        error:
          "Facebook integration not configured. Please contact system administrator.",
      },
      400,
    );
  }
  if (!tenant_id) {
    return jsonResponse({ error: "tenant_id is required" }, 400);
  }

  // The state row keeps where to send the user after Facebook redirects to the central callback.
  const state = crypto.randomUUID();
  await supabase.from("tenant_settings").upsert({
    tenant_id,
    setting_key: `facebook_oauth_state_${state}`,
    setting_value: {
      user_id,
      integration_type: integration_type || "facebook_lead_ads",
      frontend_redirect_uri: redirect_uri,
      created_at: new Date().toISOString(),
    },
  });

  const authUrl = buildFacebookAuthorizeUrl({
    appId: credentials.appId,
    callbackUrl: centralCallbackUrl(supabaseUrl),
    state: `${tenant_id}:${state}`,
  });
  return jsonResponse({ auth_url: authUrl });
}
