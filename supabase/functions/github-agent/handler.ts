import type { Database } from "../_shared/database.types.ts";
// The served request: CORS preflight, caller check (caller-access.ts), then
// one action. A user call acts as that user; an internal service-role call
// carries no user (requested_by and user_id stay null).

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { handleAnalyzeError } from "./actions/analyze-error.ts";
import { handleApproval } from "./actions/approval.ts";
import { handleChatSupport } from "./actions/chat-support.ts";
import { handleCheckPermissions } from "./actions/check-permissions.ts";
import { handleFixCode } from "./actions/fix-code.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { callerDenied } from "./caller-access.ts";
import { type AgentRequest, corsHeaders } from "./config.ts";
import { getGithubToken } from "./github-token.ts";

/** Check the caller before dispatching one tenant-scoped GitHub action. */
export async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!OPENAI_API_KEY || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error("Missing environment variables");
    }

    // Auth
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("Missing authorization header");
    }

    const supabase = createClient<Database>(
      SUPABASE_URL,
      SUPABASE_SERVICE_ROLE_KEY,
    );
    const token = authHeader.replace("Bearer ", "");

    // Internal calls from run-ai-agent come in with the service-role key as
    // the bearer. service-role tokens have no user, so getUser() returns 401.
    // Skip user auth for internal calls; identity is carried via tenant_id
    // in the request body.
    const isInternalCall = token === SUPABASE_SERVICE_ROLE_KEY;
    let callerId: string | null = null;
    if (!isInternalCall) {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser(token);
      if (authError || !user) {
        throw new Error("Unauthorized");
      }
      callerId = user.id;
    }

    const request = (await req.json()) as AgentRequest;
    const { action, tenant_id } = request;

    if (!tenant_id) {
      throw new Error("Missing tenant_id");
    }
    const denied = await callerDenied(
      supabase as unknown as DbClient,
      tenant_id,
      callerId,
      String(action),
    );
    if (denied) {
      return denied;
    }

    // Get GitHub token for this tenant
    const githubToken = await getGithubToken(supabase, tenant_id);

    switch (action) {
      case "chat_support":
        return await handleChatSupport(
          supabase,
          request,
          callerId,
          tenant_id,
          OPENAI_API_KEY,
          githubToken,
        );

      case "analyze_error":
        return await handleAnalyzeError(
          supabase,
          request,
          callerId,
          tenant_id,
          OPENAI_API_KEY,
          githubToken,
        );

      case "fix_code":
        return await handleFixCode(
          supabase,
          request,
          callerId,
          tenant_id,
          OPENAI_API_KEY,
          githubToken,
        );

      case "check_permissions":
        return await handleCheckPermissions(
          supabase,
          request,
          callerId,
          tenant_id,
        );

      case "approve_action":
        return await handleApproval(
          supabase,
          request,
          callerId,
          tenant_id,
          githubToken,
          "approved",
        );

      case "reject_action":
        return await handleApproval(
          supabase,
          request,
          callerId,
          tenant_id,
          githubToken,
          "rejected",
        );

      default:
        throw new Error(`Unknown action: ${action}`);
    }
  } catch (error) {
    console.error("Error:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
}
