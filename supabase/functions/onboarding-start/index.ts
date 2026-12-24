// Public onboarding start page (www.aios.co.il/onboarding): each visitor gets a new open
// onboarding link in the site's org, limited per IP an hour and per org a day. The org comes from
// site_sites, never from the request, and the answer holds only the new token.
import { corsHeaders } from "../_shared/cors.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { hashIp, visitorIp } from "../site-chat/request.ts";
import { siteTenantId } from "../site-chat/store.ts";
import { startPublicOnboarding } from "./start.ts";

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return reply({ error: "method_not_allowed" }, 405);
  }
  try {
    const db = serviceClient();
    const tenantId = await siteTenantId(db);
    if (!tenantId) {
      console.error("onboarding-start not_configured: no site org");
      return reply({ error: "not_configured" }, 503);
    }
    const ipHash = await hashIp(
      visitorIp(request),
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );
    const result = await startPublicOnboarding(db, tenantId, ipHash);
    if (result.status === "ok") {
      return reply({ token: result.token });
    }
    console.warn(`onboarding-start ${result.status}`);
    return reply(
      { error: result.status },
      result.status === "no_question_set" ? 503 : 429,
    );
  } catch (error) {
    console.error(
      "onboarding-start failed:",
      error instanceof Error ? error.message : String(error),
    );
    return reply({ error: "failed" }, 500);
  }
});

/** A JSON response with CORS headers that is never cached. */
function reply(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}
