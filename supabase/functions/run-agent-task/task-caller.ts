/**
 * Who may start an agent task. The function runs with verify_jwt = false and
 * calls run-ai-agent as the service, so run-ai-agent's own tenant check never
 * sees the user: a signed-in user must be a member of the task's tenant (or a
 * super admin), and Carmen's main brain still needs its access row. Service
 * callers (dispatch-agent-tasks, run-ai-agent, Carmen) are trusted as before.
 */
import { tenantUserAccess } from "../_shared/auth/tenant-access.ts";
import { internalBrainDenied } from "../_shared/carmen/brain-guard.ts";
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { DbClient } from "../_shared/supabase-clients.ts";

type TaskAuth = { kind: "user" | "service"; userId: string | null };
type TaskRef = { tenant_id?: string | null; agent_id?: string | null };

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

/** The 403 for a user outside the task's tenant, Carmen's brain refusal, or null. */
export async function taskCallerDenied(
  sb: SupabaseClient,
  auth: TaskAuth,
  task: TaskRef,
): Promise<Response | null> {
  if (auth.kind === "user") {
    const tenantId = typeof task.tenant_id === "string" ? task.tenant_id : "";
    const access =
      tenantId && auth.userId
        ? await tenantUserAccess(
            sb as unknown as DbClient,
            tenantId,
            auth.userId,
          )
        : { member: false, superAdmin: false };
    if (!access.member && !access.superAdmin) {
      console.warn(
        `[run-agent-task] refused user ${auth.userId} for tenant ${tenantId || "(none)"}`,
      );
      return new Response(
        JSON.stringify({ error: "Not a member of this organization" }),
        {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }
  }
  return await internalBrainDenied(sb, auth, {
    tenantId: task.tenant_id,
    agentId: task.agent_id,
  });
}
