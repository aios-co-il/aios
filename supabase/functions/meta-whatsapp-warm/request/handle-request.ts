// meta-whatsapp-warm: number warming / lead opt-in campaigns on a Meta
// WhatsApp line. The browser posts one action per call (see ACTIONS).
import { serviceClient } from "../../_shared/supabase-clients.ts";
import { configureAutoReply } from "../line/configure-auto-reply.ts";
import { ensureOptinTemplate } from "../line/ensure-optin-template.ts";
import { confirmAndLaunch } from "../campaign/confirm-launch.ts";
import { createCampaign } from "../campaign/create-campaign.ts";
import { dispatchBatch } from "../campaign/dispatch-batch.ts";
import { pauseCampaign } from "../campaign/pause-campaign.ts";
import { previewAudience } from "../campaign/preview-audience.ts";
import { getCampaign, listCampaigns } from "../campaign/read-campaigns.ts";
import { retryFailed } from "../campaign/retry-failed.ts";
import { corsHeaders, reply } from "../respond.ts";
import { authorize } from "./authorize.ts";
import type { WarmBody, WarmCall } from "./warm-call.ts";

type Action = {
  run: (call: WarmCall) => Promise<Response>;
  /** Only the line's owner or a super admin. */
  manage: boolean;
};

const ACTIONS: Record<string, Action> = {
  configure_auto_reply: { run: configureAutoReply, manage: true },
  ensure_optin_template: { run: ensureOptinTemplate, manage: true },
  preview_audience: { run: previewAudience, manage: false },
  create_campaign: { run: createCampaign, manage: true },
  confirm_and_launch: { run: confirmAndLaunch, manage: true },
  dispatch_batch: { run: dispatchBatch, manage: true },
  pause_campaign: { run: pauseCampaign, manage: true },
  retry_failed: { run: retryFailed, manage: true },
  list_campaigns: { run: listCampaigns, manage: false },
  get_campaign: { run: getCampaign, manage: false },
};

/** Handles one call from the warming screen. */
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
    console.error("meta-whatsapp-warm error", error);
    return reply(
      { error: error instanceof Error ? error.message : "unknown_error" },
      500,
    );
  }
}

/** Authorizes the caller on the line and runs the posted action. */
async function runAction(request: Request): Promise<Response> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const jwt = (request.headers.get("Authorization") ?? "").replace(
    /^Bearer\s+/i,
    "",
  );
  if (!supabaseUrl || !serviceKey || !jwt) {
    return reply({ error: "unauthorized" }, 401);
  }

  const admin = serviceClient();
  const body: WarmBody = await request.json().catch(() => ({}));
  const action = String(body.action ?? "");
  const tenantId = String(body.tenant_id ?? "");
  const integrationId = String(body.integration_id ?? "");
  if (!action || !tenantId || !integrationId) {
    return reply({ error: "action_tenant_id_integration_id_required" }, 400);
  }

  const access = await authorize(admin, jwt, tenantId, integrationId);
  if (access instanceof Response) {
    return access;
  }
  const handler = Object.hasOwn(ACTIONS, action) ? ACTIONS[action] : undefined;
  if (!handler) {
    return reply({ error: "unsupported_action" }, 400);
  }
  if (handler.manage && !access.canManage) {
    return reply({ error: "manage_access_required" }, 403);
  }
  return await handler.run({ admin, body, tenantId, integrationId, ...access });
}
