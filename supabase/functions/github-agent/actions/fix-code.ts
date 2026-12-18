import { getRepoSlug } from "../../_shared/github-repo.ts";
import { type AgentRequest, corsHeaders } from "../config.ts";
import { openFixPullRequest } from "../github-pr.ts";

// ==========================================
// Fix Code - creates PR on GitHub
// ==========================================

async function markFixFailed(
  supabase: any,
  approvalId: string,
  tenantId: string,
  message: string,
): Promise<void> {
  const { error } = await supabase
    .from("agent_approval_queue")
    .update({
      status: "failed",
      execution_result: { error: message },
    })
    .eq("id", approvalId)
    .eq("tenant_id", tenantId);
  if (error) {
    console.error("[github-agent] failed to mark approval failed", error);
  }
}

function fixErrorResponse(message: string, status: number): Response {
  return new Response(JSON.stringify({ success: false, error: message }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

export async function handleFixCode(
  supabase: any,
  request: AgentRequest,
  userId: string | null,
  tenantId: string,
  apiKey: string,
  githubToken: string | null,
) {
  if (!githubToken) {
    return fixErrorResponse(
      "GitHub token not configured. Go to Agent Hub settings to add it.",
      400,
    );
  }

  // This is called after approval - get the approved action
  const { approval_id } = request;
  if (!approval_id) {
    throw new Error("Missing approval_id");
  }

  const { data: approval } = await supabase
    .from("agent_approval_queue")
    .select("*")
    .eq("id", approval_id)
    .eq("tenant_id", tenantId)
    .eq("status", "approved")
    .single();

  if (!approval) {
    throw new Error("Approved action not found");
  }

  const proposed = approval.proposed_changes ?? {};
  const file_path = proposed.file_path as string | undefined;
  const new_code = proposed.new_code as string | undefined;
  if (!file_path || !new_code) {
    const message = "Missing fix details";
    await markFixFailed(supabase, approval_id, tenantId, message);
    return fixErrorResponse(message, 400);
  }

  // Get repo info from credentials metadata
  const { data: cred } = await supabase
    .from("agent_credentials")
    .select("metadata")
    .eq("tenant_id", tenantId)
    .eq("credential_type", "github_token")
    .single();

  const repo = cred?.metadata?.repo || getRepoSlug();
  const [owner, repoName] = repo.split("/");

  try {
    const { prData, branchName } = await openFixPullRequest(
      githubToken,
      owner,
      repoName,
      file_path,
      new_code,
      approval,
    );

    // 5. Update approval status
    await supabase
      .from("agent_approval_queue")
      .update({
        status: "executed",
        executed_at: new Date().toISOString(),
        execution_result: {
          pr_url: prData.html_url,
          pr_number: prData.number,
          branch: branchName,
        },
      })
      .eq("id", approval_id)
      .eq("tenant_id", tenantId);

    // Log
    await supabase.from("agent_action_log").insert({
      tenant_id: tenantId,
      action_type: "code_fix",
      action_details: { approval_id, pr_url: prData.html_url, file_path },
      status: "success",
      user_id: userId,
    });

    return new Response(
      JSON.stringify({
        success: true,
        pr_url: prData.html_url,
        pr_number: prData.number,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "GitHub fix execution failed";
    console.error("GitHub error:", err);
    await markFixFailed(supabase, approval_id, tenantId, message);
    return fixErrorResponse(message, 500);
  }
}
