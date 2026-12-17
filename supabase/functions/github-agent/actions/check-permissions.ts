import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import type { Database } from "../../_shared/database.types.ts";
import { type AgentRequest, corsHeaders } from "../config.ts";
import { getUserContext } from "../user-context.ts";

// ==========================================
// Check user permissions
// ==========================================
/** Return the target user's existing tenant permission context. */
export async function handleCheckPermissions(
  supabase: SupabaseClient<Database>,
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
