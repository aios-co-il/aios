import { type AgentRequest, corsHeaders } from "../config.ts";
import { handleFixCode } from "./fix-code.ts";

// ==========================================
// Handle approval/rejection
// ==========================================

function notFound(message: string): Response {
  return new Response(JSON.stringify({ error: message }), {
    status: 404,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function alreadyDecided(status: string): Response {
  return new Response(
    JSON.stringify({
      success: false,
      error: `Approval request is already ${status}`,
    }),
    {
      status: 409,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    },
  );
}

async function logApprovalDecision(
  supabase: any,
  tenantId: string,
  userId: string | null,
  approvalId: string,
  decision: "approved" | "rejected",
  row: { action_type?: string | null },
): Promise<void> {
  const actor = userId ?? "service";
  if (!userId) {
    console.log(
      `[github-agent] ${decision} approval ${approvalId} by service role (tenant ${tenantId})`,
    );
  }
  const { error } = await supabase.from("agent_action_log").insert({
    tenant_id: tenantId,
    action_type: decision === "approved" ? "approve_action" : "reject_action",
    action_details: {
      approval_id: approvalId,
      action_type: row.action_type,
      actor,
    },
    status: "success",
    user_id: userId,
  });
  if (error) {
    console.error("[github-agent] agent_action_log insert failed", error);
    const { error: revertError } = await supabase
      .from("agent_approval_queue")
      .update({
        status: "pending",
        approved_by: null,
        approved_at: null,
      })
      .eq("id", approvalId)
      .eq("tenant_id", tenantId)
      .eq("status", decision);
    if (revertError) {
      console.error(
        "[github-agent] failed to revert approval after audit error",
        revertError,
      );
    }
    throw new Error(`agent_action_log insert failed: ${error.message}`);
  }
}

export async function handleApproval(
  supabase: any,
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

  const nowIso = new Date().toISOString();
  const { data: decided, error: updateError } = await supabase
    .from("agent_approval_queue")
    .update({
      status,
      approved_by: userId,
      approved_at: nowIso,
    })
    .eq("id", approval_id)
    .eq("tenant_id", tenantId)
    .eq("status", "pending")
    .select("*");

  if (updateError) {
    throw new Error(
      `agent_approval_queue update failed: ${updateError.message}`,
    );
  }

  if (!decided?.length) {
    const { data: existing, error: readError } = await supabase
      .from("agent_approval_queue")
      .select("id, status")
      .eq("id", approval_id)
      .eq("tenant_id", tenantId)
      .maybeSingle();

    if (readError) {
      throw new Error(readError.message);
    }
    if (!existing) {
      return notFound("Approval request not found");
    }
    return alreadyDecided(existing.status);
  }

  const approval = decided[0];
  await logApprovalDecision(
    supabase,
    tenantId,
    userId,
    approval_id,
    status,
    approval,
  );

  if (status === "approved" && approval.action_type === "code_fix") {
    if (!githubToken) {
      const message =
        "GitHub token not configured. Go to Agent Hub settings to add it.";
      await supabase
        .from("agent_approval_queue")
        .update({
          status: "failed",
          execution_result: { error: message },
        })
        .eq("id", approval_id)
        .eq("tenant_id", tenantId);
      return new Response(JSON.stringify({ success: false, error: message }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    return await handleFixCode(
      supabase,
      { ...request, action: "fix_code" },
      userId,
      tenantId,
      "",
      githubToken,
    );
  }

  return new Response(JSON.stringify({ success: true, status }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
