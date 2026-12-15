// meta-whatsapp-auth: connects an org's Meta WhatsApp numbers (Embedded Signup
// or a manual system-user token) and manages them. The browser posts one
// action per call; "config" when none is named.
import { serviceClient } from "../../_shared/supabase-clients.ts";
import { configAction } from "../actions/config.ts";
import { diagnoseAction } from "../actions/diagnose.ts";
import { disconnectAction } from "../actions/disconnect.ts";
import { handleConnect } from "../connect/handle-connect.ts";
import { registerCloudApi } from "../register/register-cloud-api.ts";
import { corsHeaders, reply } from "../respond.ts";
import {
  metaApp,
  textField,
  type AuthBody,
  type AuthCall,
} from "./auth-call.ts";

const ACTIONS: Record<string, (call: AuthCall) => Promise<Response>> = {
  config: configAction,
  diagnose: diagnoseAction,
  disconnect: disconnectAction,
  register_cloud_api: registerCloudApi,
  complete: handleConnect,
  list_assets: handleConnect,
  connect_manual: handleConnect,
};

/** Handles one call from the connection screen. */
export async function handleRequest(request: Request): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return reply({ error: "method_not_allowed" }, 405);
  }
  try {
    return await runAction(request);
  } catch (error) {
    console.error("meta-whatsapp-auth error", error);
    return reply(
      { error: error instanceof Error ? error.message : "unknown_error" },
      500,
    );
  }
}

/** Checks the caller is a member of the org and runs the posted action. */
async function runAction(request: Request): Promise<Response> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const app = metaApp();
  const jwt = (request.headers.get("Authorization") ?? "").replace(
    /^Bearer\s+/i,
    "",
  );
  if (!supabaseUrl || !serviceKey || !jwt) {
    return reply({ error: "unauthorized" }, 401);
  }
  const admin = serviceClient();
  const { data: authData, error: authError } = await admin.auth.getUser(jwt);
  if (authError || !authData.user) {
    return reply({ error: "unauthorized" }, 401);
  }
  const user = authData.user;

  const body: AuthBody = await request.json().catch(() => ({}));
  const action = typeof body.action === "string" ? body.action : "config";
  const tenantId = textField(body, "tenant_id");
  if (!tenantId) {
    return reply({ error: "tenant_id_required" }, 400);
  }

  const [{ data: membership }, { data: superAdmin }] = await Promise.all([
    admin
      .from("tenant_users")
      .select("user_id")
      .eq("tenant_id", tenantId)
      .eq("user_id", user.id)
      .maybeSingle(),
    admin.rpc("is_super_admin", { _user_id: user.id }),
  ]);
  if (!membership && superAdmin !== true) {
    return reply({ error: "forbidden" }, 403);
  }

  const run = Object.hasOwn(ACTIONS, action) ? ACTIONS[action] : undefined;
  if (!run) {
    return reply({ error: "unsupported_action" }, 400);
  }
  return await run({
    admin,
    body,
    action,
    tenantId,
    user,
    superAdmin: superAdmin === true,
    app,
  });
}
