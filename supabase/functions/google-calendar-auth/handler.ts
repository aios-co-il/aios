// google-calendar-auth: Google's OAuth callback (no caller), then the signed-in
// user's actions: complete a connect, disconnect, init and status.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import {
  isCompleteRefusal,
  readCompleteRequest,
} from "../_shared/google-oauth/connect-handoff.ts";
import { popupCallbackResponse } from "../_shared/google-oauth/popup-handoff.ts";
import { userFacingMessage } from "../_shared/google-oauth/user-facing-error.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import {
  calendarAuthUrl,
  calendarStatus,
  disconnectCalendar,
} from "./calendar-actions.ts";
import { storeCalendarConnection } from "./store-connection.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

/** Serves one request; every thrown error becomes a generic 500. */
export async function handleCalendarAuth(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    return await route(req);
  } catch (error) {
    console.error("Error:", error);
    return json({ error: userFacingMessage(error) }, 500);
  }
}

/** The response for the request's action. */
async function route(req: Request): Promise<Response> {
  const url = new URL(req.url);
  // For OAuth callback, action comes from URL
  if (url.searchParams.get("action") === "callback") {
    return await popupCallbackResponse("google-calendar-auth", url, {
      requireTenant: false,
    });
  }

  const userId = await signedInUserId(req);
  // calendar_tokens is server-only; every query below filters by this user.
  const tokensClient = serviceClient();

  // Handle disconnect (DELETE method or action: 'disconnect')
  if (req.method === "DELETE") {
    return json(await disconnectCalendar(tokensClient, userId));
  }

  const requestBody = await req.json();
  const action = requestBody.action;
  if (action === "complete") {
    const request = await readCompleteRequest(requestBody, userId);
    if (isCompleteRefusal(request)) {
      return json({ error: request.error }, request.status);
    }
    await storeCalendarConnection(request.code, request.state.userId);
    return json({ success: true });
  }
  // Disconnect via action (for POST requests from supabase.functions.invoke)
  if (action === "disconnect") {
    return json(await disconnectCalendar(tokensClient, userId));
  }
  if (action === "init") {
    const origin = req.headers.get("origin");
    return json(await calendarAuthUrl(tokensClient, userId, origin));
  }
  if (action === "status") {
    return json(await calendarStatus(tokensClient, userId));
  }
  throw new Error("Invalid action");
}

/** The caller's user id, checked with the anon key; throws without a valid session. */
async function signedInUserId(req: Request): Promise<string> {
  const authHeader =
    req.headers.get("Authorization") || req.headers.get("authorization");
  if (!authHeader) {
    console.error("No authorization header provided");
    throw new Error("No authorization header provided");
  }

  const anonClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? "",
    { global: { headers: { Authorization: authHeader } } },
  );
  const {
    data: { user },
    error: userError,
  } = await anonClient.auth.getUser();
  if (userError || !user) {
    console.error("Auth error:", userError);
    throw new Error("Unauthorized - user not authenticated");
  }
  return user.id;
}

/** A JSON response with the CORS headers. */
function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
