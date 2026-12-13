import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { requireAuth } from "../_shared/security.ts";
import { bulkSearch } from "./actions/bulk-search.ts";
import { searchKeyword } from "./actions/search.ts";
import { testConnection } from "./actions/test-connection.ts";
import { searchTenantId, userActiveTenant } from "./caller-tenant.ts";
import { loadSearchCredentials } from "./credentials.ts";
import type { SearchRequest } from "./request.ts";
import { corsHeaders, json } from "./responses.ts";

/**
 * Rank tracking searches for the caller's tenant: "test" checks the
 * provider, "search" ranks one keyword, "bulk_search" a project's keywords.
 */
export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const body = (await req.json().catch(() => ({}))) as SearchRequest;
    const auth = await requireAuth(req);
    if (!auth) {
      return json({ error: "Unauthorized" }, 401);
    }
    const tenantId = await searchTenantId(auth, body, (userId) =>
      userActiveTenant(supabase, userId),
    );
    if (!tenantId) {
      return json({ error: "No tenant found" }, 400);
    }

    const creds = await loadSearchCredentials(supabase, tenantId);
    if (!creds.base64Token && !creds.serpApiKey) {
      return json({ error: "DataForSEO not configured" }, 400);
    }

    const { action } = body;
    if (action === "test") {
      return await testConnection(creds);
    }
    if (action === "search" && body.keyword && body.domain) {
      return await searchKeyword(
        {
          keyword: body.keyword,
          domain: body.domain,
          country: body.country,
          language: body.language,
          device: body.device,
        },
        creds,
      );
    }
    if (action === "bulk_search" && body.projectId) {
      return await bulkSearch(
        supabase,
        tenantId,
        body.projectId,
        body.keywordIds,
        creds,
      );
    }
    return json({ error: "Invalid action" }, 400);
  } catch (error) {
    console.error("Search error:", error);
    return json({ error: String(error) }, 500);
  }
}
