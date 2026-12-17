import {
  type AgentRequest,
  type GithubClient,
  corsHeaders,
} from "../config.ts";
import { getUserContext } from "../user-context.ts";

// ==========================================
// Check user permissions
// ==========================================
/** Return the target user's existing tenant permission context. */
export async function handleCheckPermissions(
  supabase: GithubClient,
  request: AgentRequest,
  userId: string | null,
  tenantId: string,
) {
  const targetUserId = request.user_id || userId;
  const context = await getUserContext(supabase, targetUserId, tenantId);

  return new Response(JSON.stringify({ success: true, ...context }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
