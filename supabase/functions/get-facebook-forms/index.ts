import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { requireAuth } from "../_shared/security.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { fetchAllPages, fetchLeadForms, fetchPageToken } from "./graph.ts";
import { resolveIntegrationToken } from "./resolve-token.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

/** A JSON answer with the CORS headers. */
function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

/**
 * The user token for the call: the access_token sent (as before), or, for
 * integration_id, the saved token read on the server for a member of the
 * integration's tenant. `server` marks the second kind, whose tokens never
 * go back to the browser.
 */
async function callerToken(
  req: Request,
  supabase: DbClient,
  body: { access_token?: string; integration_id?: string },
): Promise<{ token: string | null; server: boolean } | { response: Response }> {
  if (body.access_token || !body.integration_id) {
    return { token: body.access_token || null, server: false };
  }
  const auth = await requireAuth(req);
  if (auth?.kind !== "user" || !auth.userId) {
    return { response: json({ error: "Unauthorized" }, 401) };
  }
  const sb = supabase as unknown as Parameters<
    typeof resolveIntegrationToken
  >[0];
  const result = await resolveIntegrationToken(
    supabase,
    auth.userId,
    body.integration_id,
  );
  if (!result.ok) {
    return { response: json({ error: result.error }, result.status) };
  }
  return { token: result.token, server: true };
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const supabase = createClient(
    supabaseUrl,
    supabaseServiceKey,
  ) as unknown as DbClient;

  try {
    const body = await req.json();
    const { page_id, page_access_token } = body;
    const caller = await callerToken(req, supabase, body);
    if ("response" in caller) {
      return caller.response;
    }
    const { token: access_token, server } = caller;

    if (!access_token) {
      if (server) {
        // No saved token: the screen asks to connect, as with no token before.
        return json({ no_token: true, pages: [], forms: [] });
      }
      return json({ error: "Access token is required" }, 400);
    }

    // If no page_id provided, first get the pages the user has access to
    if (!page_id) {
      const pages = await fetchAllPages(access_token);
      if (!pages.ok) {
        return json(
          { error: "Failed to fetch pages", details: pages.details },
          400,
        );
      }
      if (server) {
        // Page tokens stay on the server; the browser only learns which pages have one.
        return json({
          pages: pages.value.map((p) => ({
            id: p.id,
            name: p.name,
            has_token: !!p.access_token,
          })),
        });
      }
      // Return pages with their access tokens
      return json({ pages: pages.value });
    }

    // Use page_access_token if provided, otherwise the page's own token
    // (looked up on the server for integration_id), otherwise access_token.
    const pageToken =
      page_access_token ||
      (server ? await fetchPageToken(page_id, access_token) : null);
    const forms = await fetchLeadForms(page_id, pageToken || access_token);
    if (!forms.ok) {
      return json(
        { error: "Failed to fetch forms", details: forms.details },
        400,
      );
    }
    return json({ forms: forms.value });
  } catch (error: unknown) {
    console.error("Error in get-facebook-forms:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return json({ error: message }, 500);
  }
});
