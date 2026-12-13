// webhook-meta-leads: receives Meta Lead Ads leads (Unified.to, a direct Meta
// webhook or a Make.com scenario) and saves them as new leads of one tenant.
// URL: /functions/v1/webhook-meta-leads?tenant_id=xxx&agency_id=yyy&secret=zzz
// (caller-gate.ts: the shared secret, a real tenant, its own agency).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { resolveTenantHomeAgencyId } from "../_shared/resolve-tenant-agency.ts";
import { authorizeLeadPost } from "./caller-gate.ts";
import { corsHeaders, json } from "./http.ts";
import { extractLeads } from "./payload.ts";
import { storeLeads } from "./store-leads.ts";

/** Answers Meta's subscription check with the challenge when the token matches. */
function verifySubscription(req: Request): Response {
  const url = new URL(req.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");
  const verifyToken =
    Deno.env.get("META_WEBHOOK_VERIFY_TOKEN") || "marketing-captain-meta";
  if (mode === "subscribe" && token === verifyToken) {
    console.log("Meta webhook verified");
    return new Response(challenge, { status: 200, headers: corsHeaders });
  }
  return new Response("Forbidden", { status: 403, headers: corsHeaders });
}

/** Checks the caller, parses the payload and saves its leads. */
async function receiveLeads(req: Request): Promise<Response> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, serviceKey);

  const target = await authorizeLeadPost(req, supabase, corsHeaders);
  if (target instanceof Response) {
    return target;
  }
  const url = new URL(req.url);
  const source = url.searchParams.get("source") || "paid_ads";

  const rawBody = await req.json();
  console.log(
    "Meta leads webhook received:",
    JSON.stringify(rawBody).substring(0, 500),
  );

  const leads = extractLeads(rawBody);
  if (!leads.length) {
    return json(
      {
        error: "No leads found in payload",
        received_keys: Object.keys(rawBody),
      },
      400,
    );
  }

  const tenantId = target.tenantId;
  const agencyId =
    target.agencyId || (await resolveTenantHomeAgencyId(supabase, tenantId));
  if (!agencyId) {
    return json({ error: "No agency found for tenant" }, 400);
  }

  const { created, skipped, errors } = await storeLeads(
    supabase,
    { tenantId, agencyId, source },
    leads,
  );
  console.log(
    `Meta leads webhook: created=${created}, skipped=${skipped}, errors=${errors.length}`,
  );
  return json({
    success: true,
    created,
    skipped,
    total_received: leads.length,
    errors: errors.length > 0 ? errors : undefined,
  });
}

/** Handles one request: CORS preflight, Meta's GET check, or a lead POST. */
export async function handleWebhookMetaLeads(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method === "GET") {
    return verifySubscription(req);
  }
  try {
    return await receiveLeads(req);
  } catch (error) {
    console.error("webhook-meta-leads error:", error);
    return json({ error: "Internal error" }, 500);
  }
}
