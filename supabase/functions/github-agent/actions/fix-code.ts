import { getRepoSlug } from "../../_shared/github-repo.ts";
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import type { Database } from "../../_shared/database.types.ts";
import { type AgentRequest, corsHeaders } from "../config.ts";
import { openFixPullRequest } from "../github-pr.ts";
import { z } from "npm:zod@3.25.76";

// ==========================================
// Fix Code - creates PR on GitHub
// ==========================================
/** Validate the tenant's approved fix before reaching any GitHub operation. */
export async function handleFixCode(
  supabase: SupabaseClient<Database>,
  request: AgentRequest,
  userId: string | null,
  tenantId: string,
  apiKey: string,
  githubToken: string | null,
) {
  if (!githubToken) {
    return new Response(
      JSON.stringify({
        error:
          "GitHub token not configured. Go to Agent Hub settings to add it.",
      }),
      {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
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

  const fix = proposedFix.safeParse(approval.proposed_changes);
  if (!fix.success) {
    console.error("[github-agent] invalid approved fix details");
    throw new Error("Missing fix details");
  }
  const { file_path, new_code } = fix.data;

  // Get repo info from credentials metadata
  const { data: cred } = await supabase
    .from("agent_credentials")
    .select("metadata")
    .eq("tenant_id", tenantId)
    .eq("credential_type", "github_token")
    .single();

  const metadata = credentialMetadata.parse(cred?.metadata);
  const repo = metadata.repo || getRepoSlug();
  if (typeof repo !== "string") {
    console.error("[github-agent] invalid configured repository");
    throw new Error("Invalid repository configuration");
  }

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
      .eq("id", approval_id);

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
    console.error("GitHub error:", err);
    throw err;
  }
}

const proposedFix = z.object({
  file_path: z.string().min(1),
  new_code: z.string().min(1),
});

const credentialMetadata = z.object({ repo: z.unknown() }).catch({});
