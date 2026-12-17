import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import type { Database } from "../../_shared/database.types.ts";
import { type AgentRequest, corsHeaders } from "../config.ts";
import { handleFixCode } from "./fix-code.ts";

// ==========================================
// Handle approval/rejection
// ==========================================
/** Record the tenant-scoped approval decision before any approved fix. */
export async function handleApproval(
  supabase: SupabaseClient<Database>,
  request: AgentRequest,
  userId: string | null,
  tenantId: string,
  githubToken: string | null,
  status: "approved" | "rejected",
) {
  const { approval_id } = request;
  if (!approval_id) {
    throw new Error("Missing approval_id");
  }

  await supabase
    .from("agent_approval_queue")
    .update({
      status,
      approved_by: userId,
      approved_at: new Date().toISOString(),
    })
    .eq("id", approval_id)
    .eq("tenant_id", tenantId);

  // If approved and it's a code fix, execute it
  if (status === "approved") {
    const { data: approval } = await supabase
      .from("agent_approval_queue")
      .select("*")
      .eq("id", approval_id)
      .eq("tenant_id", tenantId)
      .single();

    if (approval?.action_type === "code_fix" && githubToken) {
      // Trigger the fix
      return await handleFixCode(
        supabase,
        { ...request, action: "fix_code" },
        userId,
        tenantId,
        "",
        githubToken,
      );
    }
  }

  return new Response(JSON.stringify({ success: true, status }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
