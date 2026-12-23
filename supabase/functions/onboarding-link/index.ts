// Creates a personal onboarding chat link for one client or lead. The caller is signed-in staff:
// the client or lead is read with the caller's own JWT, so RLS decides whether they may see it,
// and its org comes from that row. An open link (`{ open: true, tenant_id }`) is for no card yet:
// the caller must be a member of that org, and the chat binds the link to the lead it creates. The link row is written with the service role; the raw token is
// returned once and only its SHA-256 is stored.
import { corsHeaders } from "../_shared/cors.ts";
import { requireAuth } from "../_shared/security.ts";
import {
  type DbClient,
  serviceClient,
  userClient,
} from "../_shared/supabase-clients.ts";
import {
  createOnboardingLink,
  type OnboardingKnown,
  type OnboardingTarget as Target,
} from "../_shared/onboarding/link.ts";
import { mayMakeOpenLink, openLinkTenant } from "./open.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
  const body = await request.json().catch(() => null);
  const openTenant = openLinkTenant(body);
  const target = readTarget(body);
  if (!target && !openTenant) {
    return reply({ error: "invalid" }, 400);
  }

  try {
    if (!target) {
      return await openLink(openTenant as string, auth.userId);
    }
    const authHeader = request.headers.get("Authorization") ?? "";
    const card = await visibleCard(userClient(authHeader), target);
    if (!card) {
      return reply({ error: "not_found" }, 404);
    }
    const token = await createOnboardingLink(
      serviceClient(),
      card.tenantId,
      card.target,
      auth.userId,
      card.known,
    );
    if (!token) {
      return reply({ error: "no_question_set" }, 409);
    }
    return reply({ token, target: card.target });
  } catch (error) {
    console.error(
      "onboarding-link failed:",
      error instanceof Error ? error.message : String(error),
    );
    return reply({ error: "failed" }, 500);
  }
});

/** An open link for the org when the caller is one of its members. */
async function openLink(tenantId: string, userId: string): Promise<Response> {
  const db = serviceClient();
  if (!(await mayMakeOpenLink(db, tenantId, userId))) {
    return reply({ error: "not_found" }, 404);
  }
  const token = await createOnboardingLink(db, tenantId, null, userId);
  return token
    ? reply({ token, target: null })
    : reply({ error: "no_question_set" }, 409);
}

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

/** The card the link is for, as the caller sees it under RLS: its org, target and known details. */
interface VisibleCard {
  tenantId: string;
  target: Target;
  known: OnboardingKnown;
}

/**
 * The client or lead when the caller can see it under RLS, else null. A lead that already became
 * a client gets the client's link, so the answers land on the client's card. The bot greets by
 * the contact's name and knows the business, so it does not ask them again.
 */
async function visibleCard(
  db: DbClient,
  target: Target,
): Promise<VisibleCard | null> {
  if (target.kind === "lead") {
    // tenant-scope: read as the caller (RLS); the org comes from the row the caller may see.
    const { data, error } = await db
      .from("leads")
      .select("tenant_id, client_id, contact_name, company_name")
      .eq("id", target.id)
      .maybeSingle();
    if (error) {
      throw new Error(`leads lookup failed: ${error.message}`);
    }
    if (!data?.tenant_id) {
      return null;
    }
    if (data.client_id) {
      return visibleCard(db, { kind: "client", id: data.client_id });
    }
    return {
      tenantId: data.tenant_id,
      target,
      known: { name: data.contact_name ?? "", business: data.company_name },
    };
  }
  // tenant-scope: read as the caller (RLS); the org comes from the row the caller may see.
  const { data, error } = await db
    .from("clients")
    .select("tenant_id, name, contact_name")
    .eq("id", target.id)
    .maybeSingle();
  if (error) {
    throw new Error(`clients lookup failed: ${error.message}`);
  }
  if (!data?.tenant_id) {
    return null;
  }
  return {
    tenantId: data.tenant_id,
    target,
    known: { name: data.contact_name ?? "", business: data.name },
  };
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
