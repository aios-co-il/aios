import { allowedAppOrigin } from "../_shared/google-oauth/app-origin.ts";
import { userFacingMessage } from "../_shared/google-oauth/user-facing-error.ts";
import { listAdsAccounts } from "./accounts/list-accounts.ts";
import {
  type AdsDb,
  callerClient,
  corsHeaders,
  jsonResponse,
} from "./context.ts";
import { disconnectGoogleAds } from "./disconnect.ts";
import { getAuthUrl } from "./oauth/auth-url.ts";
import { handleOAuthCallback } from "./oauth/callback.ts";
import { completeConnect } from "./oauth/complete.ts";
import { checkConnectionStatus } from "./status.ts";
import { refreshAccessToken } from "./tokens/refresh-access.ts";

type RequestBody = { action?: string; origin?: string | null };

/** Routes one request by its `action` (query string first, then body). */
export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const action = url.searchParams.get("action");
    if (action === "oauth_callback") {
      return await handleOAuthCallback(url);
    }

    const supabase = callerClient(req.headers.get("Authorization"));
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }

    const body = await readBody(req);
    // complete takes the tenant from the signed state, so it does not need a default tenant.
    if ((action || body.action) === "complete") {
      return await completeConnect(body, user.id);
    }

    const { data: tenantId } = await supabase.rpc("get_user_tenant_id", {
      _user_id: user.id,
    });
    if (!tenantId) {
      return jsonResponse({ error: "No tenant found" }, 403);
    }

    return await runAction(action || body.action, {
      supabase,
      tenantId,
      userId: user.id,
      origin: body.origin ?? req.headers.get("origin"),
    });
  } catch (error) {
    console.error("Error in google-ads-auth:", error);
    return jsonResponse({ error: userFacingMessage(error) }, 500);
  }
}

/** The JSON body of a POST, or {} when there is none or it is not JSON. */
async function readBody(req: Request): Promise<RequestBody> {
  if (req.method !== "POST") {
    return {};
  }
  try {
    const text = await req.text();
    return text ? JSON.parse(text) : {};
  } catch {
    return {};
  }
}

/** Runs one signed-in action for the caller's default tenant. */
async function runAction(
  action: string | null | undefined,
  caller: {
    supabase: AdsDb;
    tenantId: string;
    userId: string;
    origin: string | null;
  },
): Promise<Response> {
  const { supabase, tenantId, userId } = caller;
  switch (action) {
    case "get_auth_url":
      return await getAuthUrl(
        tenantId,
        userId,
        allowedAppOrigin(caller.origin),
      );
    case "get_accounts":
      return await listAdsAccounts(tenantId, userId);
    case "refresh_token":
      return await refreshAccessToken(tenantId);
    case "disconnect":
      return await disconnectGoogleAds(supabase, tenantId);
    case "check_status":
      return await checkConnectionStatus(tenantId, userId);
    default:
      return jsonResponse({ error: "Invalid action" }, 400);
  }
}
