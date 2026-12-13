// make-api: runs one Make.com action for a signed-in user, with the Make
// account the request sent or its tenant's saved one (resolve-credentials.ts).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { serviceClient } from "../_shared/supabase-clients.ts";
import { ACTIONS } from "./actions/registry.ts";
import { MakeApiError } from "./make-client.ts";
import { corsHeaders, json } from "./respond.ts";
import { type MakeAPIRequest, requestFields } from "./request.ts";
import { resolveMakeCredentials } from "./resolve-credentials.ts";

/** Answers one make-api request. */
export async function handleMakeApi(req: Request): Promise<Response> {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const user = await callerUser(req);
    if (!user) {
      return json({ error: "Unauthorized" }, 401);
    }

    const body: MakeAPIRequest = await req.json();
    const fields = requestFields(body);

    const creds = await resolveMakeCredentials(serviceClient(), user.id, body);
    if (!creds.ok) {
      return json({ error: creds.error }, creds.status);
    }

    const action = ACTIONS.get(fields.action);
    if (!action) {
      return json({ error: `Unknown action: ${fields.action}` }, 400);
    }
    const outcome = await action({ fields, account: creds.credentials });
    if ("error" in outcome) {
      return json({ error: outcome.error }, 400);
    }
    return new Response(JSON.stringify(outcome.result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Error in make-api function:", err);
    return errorResponse(err);
  }
}

/** The signed-in user of the request's Authorization header, or null. */
async function callerUser(req: Request) {
  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? "",
    {
      global: {
        headers: { Authorization: req.headers.get("Authorization") ?? "" },
      },
    },
  );
  const {
    data: { user },
    error: userError,
  } = await supabaseClient.auth.getUser();
  if (userError || !user) {
    console.error("Auth error:", userError);
    return null;
  }
  return user;
}

/** Make.com's status and error, with a hint on a permission error; anything else is a 500. */
function errorResponse(err: unknown): Response {
  if (err instanceof MakeApiError) {
    const isPermissionDenied =
      err.status === 403 ||
      err.parsedBody?.code === "SC403" ||
      (typeof err.rawBody === "string" && err.rawBody.includes("SC403"));

    const hint = isPermissionDenied
      ? "Permission denied from Make.com. Verify the API Token has permissions for Connections/Scenarios (e.g. connections:read, scenarios:read) AND that the Team ID belongs to your user/team. If you generated a limited-scope token, create a new token with the required scopes."
      : undefined;

    return json(
      {
        error: err.message,
        status: err.status,
        make_error: err.parsedBody ?? err.rawBody,
        hint,
      },
      err.status,
    );
  }

  return json({ error: err instanceof Error ? err.message : String(err) }, 500);
}
