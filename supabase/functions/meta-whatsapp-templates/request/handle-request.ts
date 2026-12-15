// meta-whatsapp-templates: lists, creates and deletes a Meta WhatsApp line's
// message templates, and uploads header media. "list" when no action is named.
import { cloudApiTransport } from "../../_shared/kapso/cloud-api.ts";
import { serviceClient } from "../../_shared/supabase-clients.ts";
import { deleteTemplate } from "../actions/delete-template.ts";
import { listTemplates } from "../actions/list-templates.ts";
import { uploadMedia } from "../actions/upload-media.ts";
import { createTemplate } from "../create/create-template.ts";
import { corsHeaders, reply } from "../respond.ts";
import { lineAccess } from "./line-access.ts";
import {
  settingsObject,
  type TemplatesBody,
  type TemplatesCall,
} from "./templates-call.ts";

const ACTIONS: Record<string, (call: TemplatesCall) => Promise<Response>> = {
  list: listTemplates,
  upload_media: uploadMedia,
  create: createTemplate,
  delete: deleteTemplate,
};

/** Handles one call from the templates screen. */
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
    console.error("meta-whatsapp-templates error", error);
    return reply(
      { error: error instanceof Error ? error.message : "unknown_error" },
      500,
    );
  }
}

/** Checks access to the line, picks its transport and runs the action. */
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
  const { data: authData, error: authError } = await admin.auth.getUser(jwt);
  if (authError || !authData.user) {
    return reply({ error: "unauthorized" }, 401);
  }

  const body: TemplatesBody = await request.json().catch(() => ({}));
  const action = typeof body.action === "string" ? body.action : "list";
  const tenantId = typeof body.tenant_id === "string" ? body.tenant_id : "";
  const integrationId =
    typeof body.integration_id === "string" ? body.integration_id : "";
  if (!tenantId || !integrationId) {
    return reply({ error: "tenant_id_and_integration_id_required" }, 400);
  }

  const access = await lineAccess(
    admin,
    authData.user.id,
    tenantId,
    integrationId,
  );
  if (access instanceof Response) {
    return access;
  }
  if (action !== "list" && !access.canManage) {
    return reply({ error: "manage_access_required" }, 403);
  }

  const settings = settingsObject(access.line.settings);
  const wabaId = String(settings.waba_id ?? "");
  if (!wabaId) {
    return reply({ error: "waba_id_missing" }, 400);
  }
  const route = await cloudApiTransport(admin, access.line, settings);
  if (!route.ok) {
    return reply({ error: route.error }, 400);
  }
  const run = Object.hasOwn(ACTIONS, action) ? ACTIONS[action] : undefined;
  if (!run) {
    return reply({ error: "unsupported_action" }, 400);
  }
  return await run({
    admin,
    body,
    settings,
    transport: route.transport,
    baseUrl: `${route.transport.baseUrl}/${wabaId}/message_templates`,
    canManage: access.canManage,
  });
}
