/**
 * Who may post leads here. The tenant and agency come from the URL, so a post
 * counts only with the shared webhook secret (META_LEADS_WEBHOOK_SECRET, as
 * `?secret=` or the x-webhook-secret header), for a tenant that exists, and
 * with an agency that tenant owns or has access to. Unset secret: no posts.
 */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { timingSafeEqual } from "../_shared/security.ts";

/** The tenant and the agency the URL named, once the caller is allowed. */
export type LeadTarget = { tenantId: string; agencyId: string | null };

/** A JSON refusal with the webhook's headers. */
function refuse(
  headers: Record<string, string>,
  status: number,
  error: string,
): Response {
  console.warn(`[webhook-meta-leads] refused: ${error}`);
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { ...headers, "Content-Type": "application/json" },
  });
}

/** Whether the call carries the webhook secret. */
function hasSecret(req: Request, url: URL): boolean {
  const expected = Deno.env.get("META_LEADS_WEBHOOK_SECRET");
  const secret =
    url.searchParams.get("secret") ?? req.headers.get("x-webhook-secret");
  return !!expected && !!secret && timingSafeEqual(secret, expected);
}

/** Whether the tenant owns the agency or has access to it. */
async function agencyServesTenant(
  supabase: SupabaseClient,
  tenantId: string,
  agencyId: string,
): Promise<boolean> {
  const { data: owned } = await supabase
    .from("agencies")
    .select("id")
    .eq("id", agencyId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (owned) {
    return true;
  }
  const { data: shared } = await supabase
    .from("agency_tenant_access")
    .select("agency_id")
    .eq("agency_id", agencyId)
    .eq("accessing_tenant_id", tenantId)
    .maybeSingle();
  return !!shared;
}

/** The URL's tenant and agency, or the refusal to answer. */
export async function authorizeLeadPost(
  req: Request,
  supabase: SupabaseClient,
  headers: Record<string, string>,
): Promise<LeadTarget | Response> {
  const url = new URL(req.url);
  if (!hasSecret(req, url)) {
    return refuse(headers, 401, "Unauthorized");
  }
  const tenantId = url.searchParams.get("tenant_id");
  if (!tenantId) {
    return refuse(headers, 400, "tenant_id required");
  }
  const { data: tenant } = await supabase
    .from("tenants")
    .select("id")
    .eq("id", tenantId)
    .maybeSingle();
  if (!tenant) {
    return refuse(headers, 404, "Unknown tenant");
  }
  const agencyId = url.searchParams.get("agency_id");
  if (agencyId && !(await agencyServesTenant(supabase, tenantId, agencyId))) {
    return refuse(headers, 403, "Forbidden");
  }
  return { tenantId, agencyId };
}
