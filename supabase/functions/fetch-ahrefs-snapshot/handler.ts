import { serviceClient } from "../_shared/supabase-clients.ts";
import { normalizeDomain } from "./domain.ts";
import { corsHeaders, jsonResponse } from "./json.ts";
import { readSnapshotRequest } from "./request/body.ts";
import { refuseOutsider } from "./request/access.ts";
import { authorizeCaller } from "./request/caller.ts";
import { loadClient } from "./request/client.ts";
import { runFullSnapshot } from "./snapshot/full-snapshot.ts";
import { refreshTrackedOnly } from "./tracked/tracked-only.ts";

/**
 * Fetches a client's Ahrefs snapshot, or with `tracked_only` refreshes only
 * its tracked keywords. The domain is the request's, else the client's
 * ahrefs_domain, else its website.
 */
export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const apiKey = Deno.env.get("AHREFS_API_KEY");
    if (!apiKey) {
      return jsonResponse({ error: "Ahrefs API key not configured" }, 400);
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return jsonResponse({ error: "No authorization header" }, 401);
    }
    const caller = await authorizeCaller(authHeader, serviceKey);
    if (!caller) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }

    const request = await readSnapshotRequest(req);
    if (!request.clientId) {
      return jsonResponse({ error: "Missing clientId" }, 400);
    }

    const supabase = serviceClient();
    const client = await loadClient(supabase, request.clientId);
    if (!client) {
      return jsonResponse({ error: "Client not found" }, 404);
    }
    const refusal = await refuseOutsider(supabase, caller, client);
    if (refusal) {
      return refusal;
    }

    const domain = normalizeDomain(
      request.domain || client.ahrefs_domain || client.website,
    );
    if (!domain) {
      return jsonResponse(
        {
          error:
            "No domain available — set the client website or pass a domain",
        },
        400,
      );
    }

    const ctx = {
      supabase,
      supabaseUrl,
      serviceKey,
      apiKey,
      caller,
      client,
      domain,
      request,
    };
    return request.trackedOnly
      ? await refreshTrackedOnly(ctx)
      : await runFullSnapshot(ctx);
  } catch (error) {
    console.error("Error in fetch-ahrefs-snapshot:", error);
    return jsonResponse(
      { error: error instanceof Error ? error.message : "Unknown error" },
      500,
    );
  }
}
