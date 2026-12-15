import {
  type FbDb,
  facebookCredentials,
  GRAPH,
  jsonResponse,
} from "./context.ts";
import type { ActionContext } from "./handler.ts";
import { type TakenState, takeOAuthState } from "./oauth/state.ts";
import {
  exchangeCode,
  longLivedToken,
  requireToken,
  tokenExpiresAt,
} from "./oauth/tokens.ts";

/** The older JSON callback: the app posts the code, gets the first page of Pages back. */
export async function legacyCallback({
  req,
  supabase,
  userId,
}: ActionContext): Promise<Response> {
  const { code, state, redirect_uri } = await req.json();
  if (!code || !state) {
    return jsonResponse({ error: "code and state are required" }, 400);
  }

  const stored = await takeOAuthState(supabase, state);
  // A state works only for the user it was issued to.
  if (!stored || stored.value.user_id !== userId) {
    return jsonResponse({ error: "Invalid or expired state" }, 400);
  }

  const credentials = facebookCredentials();
  if (!credentials) {
    return jsonResponse({ error: "Facebook integration not configured" }, 400);
  }

  const short = await exchangeCode(
    credentials,
    redirect_uri || stored.value.redirect_uri,
    code,
  );
  if (!short.ok) {
    console.error("Token exchange error:", short.data);
    return jsonResponse(
      { error: "Failed to exchange code for token", details: short.data },
      400,
    );
  }
  const { finalToken, finalExpiry } = await longLivedToken(
    credentials,
    short.data,
  );

  const pagesResponse = await fetch(
    `${GRAPH}/me/accounts?access_token=${finalToken}`,
  );
  const pagesData = await pagesResponse.json();
  const pages = pagesData.data || [];

  await upsertConnection(supabase, stored, {
    api_key: finalToken,
    settings: { pages, token_expires_at: tokenExpiresAt(finalExpiry) },
  });
  return jsonResponse({ success: true, pages });
}

/** Updates the user's own connection row, or inserts one. */
async function upsertConnection(
  supabase: FbDb,
  stored: TakenState,
  fields: { api_key: string | undefined; settings: Record<string, unknown> },
): Promise<void> {
  const { tenantId } = stored;
  const { user_id, integration_type } = stored.value;
  let existingIntQuery = supabase
    .from("tenant_integrations")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("integration_type", integration_type)
    .is("shared_from_integration_id", null);
  existingIntQuery = user_id
    ? existingIntQuery.eq("user_id", user_id)
    : existingIntQuery.is("user_id", null);
  const { data: existingInt } = await existingIntQuery.maybeSingle();

  const token = requireToken(fields.api_key);
  const integrationData = {
    tenant_id: tenantId,
    user_id: user_id || null,
    integration_type,
    api_key: token,
    api_token_last_4: token.slice(-4),
    is_active: true,
    settings: fields.settings,
    updated_at: new Date().toISOString(),
  };
  if (existingInt) {
    await supabase
      .from("tenant_integrations")
      .update(integrationData)
      .eq("id", existingInt.id);
  } else {
    await supabase.from("tenant_integrations").insert(integrationData);
  }
}
