import {
  redirectHandoff,
  redirectHandoffError,
  UNKNOWN_TENANT_SLUG,
} from "../../_shared/google-oauth/handoff-response.ts";
import {
  INVALID_STATE_ERROR,
  MISSING_CODE_ERROR,
} from "../../_shared/google-oauth/handoff-contract.ts";
import {
  claimedStateOrigin,
  oauthStateSecret,
  verifyOAuthState,
} from "../../_shared/google-oauth/oauth-state.ts";
import { adminClient } from "../context.ts";

/** Google's redirect back: hands the code to the signed-in app, or an error. */
export async function handleOAuthCallback(url: URL): Promise<Response> {
  const code = url.searchParams.get("code");
  const error = url.searchParams.get("error");
  const supabase = adminClient();

  const state = await verifyOAuthState(
    url.searchParams.get("state"),
    oauthStateSecret(),
  );
  if (!state?.tenantId) {
    return redirectHandoffError(
      "google-ads-auth",
      claimedStateOrigin(url.searchParams.get("state") ?? ""),
      null,
      INVALID_STATE_ERROR,
    );
  }

  const { data: tenant } = await supabase
    .from("tenants")
    .select("slug")
    .eq("id", state.tenantId)
    .single();
  const tenantSlug: string = tenant?.slug || UNKNOWN_TENANT_SLUG;

  if (error) {
    return redirectHandoffError(
      "google-ads-auth",
      state.origin,
      tenantSlug,
      error,
    );
  }
  if (!code) {
    return redirectHandoffError(
      "google-ads-auth",
      state.origin,
      tenantSlug,
      MISSING_CODE_ERROR,
    );
  }
  return redirectHandoff(
    "google-ads-auth",
    state,
    tenantSlug,
    code,
    url.searchParams.get("state") ?? "",
  );
}
