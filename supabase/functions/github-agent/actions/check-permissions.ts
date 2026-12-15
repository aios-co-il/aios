import { type AgentRequest, corsHeaders } from "../config.ts";
import { getUserContext } from "../user-context.ts";

// ==========================================
// Check user permissions
// ==========================================
export async function handleCheckPermissions(
  supabase: any,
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
