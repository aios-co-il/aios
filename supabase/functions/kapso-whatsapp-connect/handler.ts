// Connects an organization's official WhatsApp number through Kapso.
// `start` returns a Kapso setup link (Meta's embedded signup, run by Kapso);
// `complete` runs when the user comes back from it and saves each number the
// organization's Kapso customer connected as a `meta_whatsapp` line with
// `settings.provider = "kapso"`, so sending, templates and inbound messages
// reuse the Cloud API code (`_shared/kapso/cloud-api.ts`).
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { corsHeaders } from "../_shared/cors.ts";
import {
  type Caller,
  ConnectRefusal,
  type KapsoConnectDeps,
} from "./contract.ts";
import type { KapsoPlatform } from "./platform.ts";
import { KapsoApiError } from "./platform-response.ts";
import type { SavedLine } from "./response.ts";
import { isConnected } from "./number-status.ts";
import { connectNumber } from "./save-line.ts";
import { startSetup, tenantKapsoCustomer } from "./setup-link.ts";

/** The connect endpoint: CORS, the caller's membership, then the action. */
export async function handleKapsoConnect(
  request: Request,
  deps: KapsoConnectDeps,
): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return reply({ error: "method_not_allowed" }, 405);
  }

  try {
    const body = await requestBody(request);
    const caller = await authorizedCaller(request, body, deps.admin);
    if (!deps.platform) {
      console.error("[kapso] KAPSO_API_KEY or KAPSO_WEBHOOK_SECRET is not set");
      return reply({ error: "kapso_not_configured" }, 503);
    }

    if (body.action === "start") {
      const url = await startSetup(request, body, caller, deps, deps.platform);
      return reply({ success: true, url });
    }
    if (body.action === "complete") {
      const connections = await completeSetup(
        body,
        caller,
        deps,
        deps.platform,
      );
      return reply({ success: true, connections });
    }
    return reply({ error: "unsupported_action" }, 400);
  } catch (error) {
    if (error instanceof ConnectRefusal) {
      return reply({ error: error.code }, error.status);
    }
    if (error instanceof KapsoApiError) {
      return reply({ error: "kapso_request_failed" }, 502);
    }
    console.error("kapso-whatsapp-connect error", error);
    return reply({ error: "unknown_error" }, 500);
  }
}

/** The signed-in user, who must belong to the body's tenant (or be a super admin). */
async function authorizedCaller(
  request: Request,
  body: Record<string, unknown>,
  admin: SupabaseClient,
): Promise<Caller> {
  const jwt = (request.headers.get("Authorization") ?? "").replace(
    /^Bearer\s+/i,
    "",
  );
  if (!jwt) {
    throw new ConnectRefusal(401, "unauthorized");
  }
  const { data: authData, error: authError } = await admin.auth.getUser(jwt);
  if (authError || !authData.user) {
    throw new ConnectRefusal(401, "unauthorized");
  }
  const tenantId = typeof body.tenant_id === "string" ? body.tenant_id : "";
  if (!tenantId) {
    throw new ConnectRefusal(400, "tenant_id_required");
  }

  const [membership, superAdmin] = await Promise.all([
    admin
      .from("tenant_users")
      .select("user_id")
      .eq("tenant_id", tenantId)
      .eq("user_id", authData.user.id)
      .maybeSingle(),
    admin.rpc("is_super_admin", { _user_id: authData.user.id }),
  ]);
  if (membership.error) {
    throw membership.error;
  }
  if (superAdmin.error) {
    throw superAdmin.error;
  }
  if (!membership.data && superAdmin.data !== true) {
    throw new ConnectRefusal(403, "forbidden");
  }
  return {
    userId: authData.user.id,
    tenantId,
    isSuperAdmin: superAdmin.data === true,
  };
}

/** Saves the numbers the organization's Kapso customer connected and points their webhooks at AIOS. */
async function completeSetup(
  body: Record<string, unknown>,
  caller: Caller,
  deps: KapsoConnectDeps,
  platform: KapsoPlatform,
): Promise<Array<SavedLine>> {
  const customer = await tenantKapsoCustomer(
    deps.admin,
    platform,
    caller.tenantId,
  );
  const wanted =
    typeof body.phone_number_id === "string" ? body.phone_number_id : "";
  // Only numbers Kapso lists under this organization's own customer, so a
  // phone_number_id from the redirect cannot attach another customer's line.
  const numbers = (await platform.customerPhoneNumbers(customer.id)).filter(
    (number) =>
      number.phone_number_id &&
      number.customer_id === customer.id &&
      isConnected(number) &&
      (!wanted || number.phone_number_id === wanted),
  );
  if (!numbers.length) {
    throw new ConnectRefusal(404, "kapso_no_connected_numbers");
  }

  const saved: Array<SavedLine> = [];
  for (const number of numbers) {
    saved.push(
      await connectNumber(number, customer.id, caller, deps, platform),
    );
  }
  return saved;
}

/** The JSON object the client sent; anything else is refused. */
async function requestBody(request: Request): Promise<Record<string, unknown>> {
  const body: unknown = await request.json().catch((error) => {
    console.warn("[kapso] request body is not JSON", error);
    return null;
  });
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ConnectRefusal(400, "invalid_body");
  }
  return body as Record<string, unknown>;
}

/** A JSON response with CORS headers. */
function reply(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
