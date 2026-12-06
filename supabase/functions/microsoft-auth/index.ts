// Microsoft 365 / Outlook OAuth: connect, complete, status and disconnect for the
// signed-in user (AIO-330). The connection lives in microsoft_connections and
// its tokens in Vault, which only the service role reads.
import { corsHeaders } from "../_shared/cors.ts";
import { tenantUserAccess } from "../_shared/auth/tenant-access.ts";
import { serviceClient, userClient } from "../_shared/supabase-clients.ts";
import { allowedAppOrigin } from "../_shared/google-oauth/app-origin.ts";
import { handleCallback } from "./callback.ts";
import { completeConnection } from "./complete.ts";
import { signOAuthState } from "../_shared/google-oauth/oauth-state.ts";
import { isCompleteRefusal } from "../_shared/google-oauth/connect-handoff.ts";
import { readMicrosoftCompleteRequest } from "./complete-request.ts";
import {
  buildAuthorizeUrl,
  CODE_CHALLENGE_PATTERN,
  microsoftOAuthConfig,
  microsoftStateKey,
} from "./graph-oauth.ts";
import { connectionStatus, disconnect } from "./connection.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  const url = new URL(req.url);
  if (req.method === "GET") {
    try {
      return await handleCallback(url);
    } catch (error) {
      console.error("microsoft-auth callback failed:", error);
      return new Response("Microsoft connection failed", { status: 500 });
    }
  }
  try {
    return await handleAction(req);
  } catch (error) {
    console.error("microsoft-auth action failed:", error);
    return json({ error: "Microsoft connection request failed" }, 500);
  }
});

/** Runs an authenticated action: init (consent URL), complete (store the tokens), status or disconnect. */
async function handleAction(req: Request): Promise<Response> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return json({ error: "Unauthorized" }, 401);
  }
  const caller = userClient(authHeader);
  const {
    data: { user },
    error: userError,
  } = await caller.auth.getUser();
  if (userError || !user) {
    return json({ error: "Unauthorized" }, 401);
  }

  const body: Record<string, unknown> = await req
    .json()
    .catch((error: unknown) => {
      console.warn("microsoft-auth: unreadable body", String(error));
      return {};
    });
  switch (body.action) {
    case "init":
      return await initConnection(user.id, body, req.headers.get("origin"));
    case "complete":
      return await complete(user.id, body);
    case "status":
      return json(await connectionStatus(caller));
    case "disconnect":
      await disconnect(user.id);
      return json({ success: true });
    default:
      return json({ error: "Invalid action" }, 400);
  }
}

/** Returns the Microsoft consent URL for the browser's PKCE challenge, after checking the caller belongs to the tenant. */
async function initConnection(
  userId: string,
  body: Record<string, unknown>,
  requestOrigin: string | null,
): Promise<Response> {
  const { tenantId, codeChallenge } = body;
  if (typeof tenantId !== "string") {
    return json({ error: "Missing tenantId" }, 400);
  }
  if (
    typeof codeChallenge !== "string" ||
    !CODE_CHALLENGE_PATTERN.test(codeChallenge)
  ) {
    return json({ error: "Missing or invalid codeChallenge" }, 400);
  }
  const access = await tenantUserAccess(serviceClient(), tenantId, userId);
  if (!access.member && !access.superAdmin) {
    return json({ error: "Forbidden" }, 403);
  }
  const config = microsoftOAuthConfig();
  const state = await signOAuthState(
    {
      userId,
      tenantId,
      origin: allowedAppOrigin(requestOrigin),
      addNew: false,
    },
    microsoftStateKey(config.clientSecret),
  );
  return json({ authUrl: buildAuthorizeUrl(config, state, codeChallenge) });
}

/** Stores the tokens for a code the signed-in user's own connect returned. */
async function complete(
  userId: string,
  body: Record<string, unknown>,
): Promise<Response> {
  const config = microsoftOAuthConfig();
  const request = await readMicrosoftCompleteRequest(
    body,
    userId,
    microsoftStateKey(config.clientSecret),
  );
  if (isCompleteRefusal(request)) {
    return json({ error: request.error }, request.status);
  }
  const refusal = await completeConnection(config, request);
  if (refusal) {
    return json({ error: refusal.error }, refusal.status);
  }
  return json({ success: true });
}

/** A JSON response with CORS headers. */
function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
