import type { FbRequest } from "./contracts.ts";
import { thrownMessage } from "../_shared/carmen-tools/error.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { fbTokenSource } from "../_shared/ad-tools/fb-gate.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { FB_ACTIONS } from "./actions/handlers.ts";
import { authorizeFbCall } from "./gate.ts";
import { fbGet } from "./graph.ts";
import { corsHeaders, err, ok } from "./http.ts";
import { resolveFbToken } from "./token.ts";

/** Gate the caller, require confirmed=true, run the action and log it. */
export async function handleFbRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  try {
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      serviceRoleKey,
    );
    const parsed = await req.json().catch(() => ({}));
    const body: FbRequest = parsed && typeof parsed === "object" ? parsed : {};
    const { action, confirmed } = body;

    // Never trust tenant_id from the body for a user: the gate derives it.
    const gate = await authorizeFbCall(
      req,
      { ...body },
      {
        db: serviceClient(),
        serviceRoleKey,
        resolveFbToken: (tenantId, clientId) =>
          resolveFbToken(supabase, tenantId, clientId),
        fbGet,
      },
    );
    if (!gate.ok) {
      return err(gate.error, gate.status, { message: gate.message });
    }
    const caller = gate.caller;
    const tenant_id = caller.tenantId;

    if (!tenant_id || !action) {
      return err("tenant_id and action required");
    }
    if (!confirmed) {
      return err("not_confirmed", 403, {
        message: "דורש אישור מפורש (confirmed=true)",
      });
    }

    const src = fbTokenSource(caller, body.client_id);
    const token = await resolveFbToken(supabase, src.tenantId, src.clientId);
    if (!token) {
      return err("fb_not_connected", 400);
    }

    if (typeof action !== "string" || !Object.hasOwn(FB_ACTIONS, action)) {
      return err("invalid_action", 400, {
        valid: [
          "create_campaign",
          "create_adset",
          "create_ad",
          "create_creative_from_media",
          "replace_lead_form",
          "update_budget",
          "pause",
          "resume",
          "duplicate_ad_variants",
        ],
      });
    }
    const outcome = await FB_ACTIONS[action]({
      body,
      supabase,
      tenant_id,
      token,
      caller,
      action,
    });
    if (outcome instanceof Response) {
      return outcome;
    }
    const result = outcome;

    await supabase
      .from("agent_action_log")
      .insert({
        tenant_id,
        user_id: caller.kind === "user" ? caller.userId : null,
        action_type: `fb_${action}`,
        status: "success",
        action_details: { request: body, result, caller: caller.kind },
      })
      .then(
        () => {},
        () => {},
      );

    return ok({ action, ...result });
  } catch (e) {
    console.error("[carmen-fb-tools]", e);
    return err(String(thrownMessage(e) || e), 500);
  }
}
