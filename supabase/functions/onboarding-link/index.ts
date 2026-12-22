// Creates a personal onboarding chat link for one client or lead. The caller is signed-in staff:
// the client or lead is read with the caller's own JWT, so RLS decides whether they may see it,
// and its org comes from that row. The link row is written with the service role; the raw token is
// returned once and only its SHA-256 is stored.
import { corsHeaders } from "../_shared/cors.ts";
import { requireAuth } from "../_shared/security.ts";
import {
  type DbClient,
  serviceClient,
  userClient,
} from "../_shared/supabase-clients.ts";
import { newToken, sha256Hex } from "../_shared/onboarding/token.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Which card the link is for. */
type Target = { kind: "client" | "lead"; id: string };

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return reply({ error: "method_not_allowed" }, 405);
  }

  const auth = await requireAuth(request);
  if (!auth || auth.kind !== "user" || !auth.userId) {
    return reply({ error: "unauthorized" }, 401);
  }
  const target = readTarget(await request.json().catch(() => null));
  if (!target) {
    return reply({ error: "invalid" }, 400);
  }

  try {
    const authHeader = request.headers.get("Authorization") ?? "";
    const tenantId = await visibleTenantId(userClient(authHeader), target);
    if (!tenantId) {
      return reply({ error: "not_found" }, 404);
    }
    const token = await createLink(
      serviceClient(),
      tenantId,
      target,
      auth.userId,
    );
    if (!token) {
      return reply({ error: "no_question_set" }, 409);
    }
    return reply({ token });
  } catch (error) {
    console.error(
      "onboarding-link failed:",
      error instanceof Error ? error.message : String(error),
    );
    return reply({ error: "failed" }, 500);
  }
});

/** The client or lead id from the body; null unless exactly one valid id is given. */
function readTarget(body: unknown): Target | null {
  const value = (body ?? {}) as { client_id?: unknown; lead_id?: unknown };
  const clientId = typeof value.client_id === "string" ? value.client_id : "";
  const leadId = typeof value.lead_id === "string" ? value.lead_id : "";
  if (UUID.test(clientId) && !leadId) {
    return { kind: "client", id: clientId };
  }
  if (UUID.test(leadId) && !clientId) {
    return { kind: "lead", id: leadId };
  }
  return null;
}

/** The org of the client or lead when the caller can see it under RLS, else null. */
async function visibleTenantId(
  db: DbClient,
  target: Target,
): Promise<string | null> {
  const table = target.kind === "client" ? "clients" : "leads";
  // tenant-scope: read as the caller (RLS); the org comes from the row the caller may see.
  const { data, error } = await db
    .from(table)
    .select("tenant_id")
    .eq("id", target.id)
    .maybeSingle();
  if (error) {
    throw new Error(`${table} lookup failed: ${error.message}`);
  }
  return data?.tenant_id ?? null;
}

/** Inserts the link with the org's default question set; returns its token, or null without a set. */
async function createLink(
  db: DbClient,
  tenantId: string,
  target: Target,
  userId: string,
): Promise<string | null> {
  const { data: set, error } = await db
    .from("onboarding_question_sets")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("key", "default")
    .maybeSingle();
  if (error) {
    throw new Error(`question set lookup failed: ${error.message}`);
  }
  if (!set) {
    console.warn(`onboarding-link: org ${tenantId} has no question set`);
    return null;
  }

  const token = newToken();
  const { error: insertError } = await db.from("onboarding_links").insert({
    tenant_id: tenantId,
    client_id: target.kind === "client" ? target.id : null,
    lead_id: target.kind === "lead" ? target.id : null,
    question_set_id: set.id,
    token_hash: await sha256Hex(token),
    created_by: userId,
  });
  if (insertError) {
    throw new Error(`link insert failed: ${insertError.message}`);
  }
  return token;
}

/** A JSON response with CORS headers that is never cached. */
function reply(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}
