import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import type { Database } from "../../_shared/database.types.ts";
import { AI_GATEWAY_URL, type AgentRequest, corsHeaders } from "../config.ts";
import { readGithubFile } from "../github-file.ts";

// ==========================================
// Analyze Error
// ==========================================
/** Analyze an error and queue a proposed fix for approval. */
export async function handleAnalyzeError(
  supabase: SupabaseClient<Database>,
  request: AgentRequest,
  userId: string | null,
  tenantId: string,
  apiKey: string,
  githubToken: string | null,
) {
  const { error: errorMsg, file_path, stack_trace } = request;
  if (!errorMsg) {
    throw new Error("Missing error");
  }

  // If we have GitHub token, try to read the file
  let fileContent = "";
  if (githubToken && file_path) {
    fileContent = await readGithubFile(githubToken, file_path);
  }

  const analysisPrompt = `Analyze this error from the AIOS CRM system:

Error: ${errorMsg}
${stack_trace ? `Stack trace: ${stack_trace}` : ""}
${file_path ? `File: ${file_path}` : ""}
${fileContent ? `File content:\n${fileContent}` : ""}

Return JSON:
{
  "diagnosis": "explanation of the issue in Hebrew",
  "is_bug": true/false,
  "severity": "low"|"medium"|"high"|"critical",
  "suggested_fix": "description of fix" or null,
  "fix_code": "the corrected code" or null,
  "file_path": "path to fix" or null
}`;

  const aiResponse = await fetch(AI_GATEWAY_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are an expert developer analyzing errors in a React + TypeScript + Supabase application.",
        },
        { role: "user", content: analysisPrompt },
      ],
    }),
  });

  if (!aiResponse.ok) {
    throw new Error(`AI error: ${aiResponse.status}`);
  }

  const aiData = await aiResponse.json();
  const content = aiData.choices?.[0]?.message?.content || "";

  let analysis;
  try {
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    analysis = jsonMatch ? JSON.parse(jsonMatch[0]) : { diagnosis: content };
  } catch {
    analysis = { diagnosis: content };
  }

  // If it's a bug with a fix, add to approval queue
  if (analysis.is_bug && analysis.fix_code) {
    await supabase.from("agent_approval_queue").insert({
      tenant_id: tenantId,
      requested_by: userId,
      action_type: "code_fix",
      title: `תיקון באג: ${errorMsg.substring(0, 100)}`,
      description: analysis.diagnosis,
      context: { error: errorMsg, stack_trace, file_path, analysis },
      proposed_changes: {
        file_path: analysis.file_path || file_path,
        new_code: analysis.fix_code,
      },
      status: "pending",
    });
  }

  // Log
  await supabase.from("agent_action_log").insert({
    tenant_id: tenantId,
    action_type: "analyze_error",
    action_details: { error: errorMsg, file_path, analysis },
    status: analysis.is_bug ? "pending_approval" : "success",
    user_id: userId,
  });

  return new Response(JSON.stringify({ success: true, analysis }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
