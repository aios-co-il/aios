import { toolResultMetadata } from "../tool-result-metadata.ts";
import type { RunState } from "./state.ts";
import { extractMeetingUrl } from "../../_shared/meeting-url.ts";
import { isBlockedInWorkshop } from "../../_shared/workshop/blocked-tools.ts";
import { asUuidOrNull } from "../../_shared/uuid.ts";
import { resolveModelId } from "../../_shared/models.ts";
import { isToolDisabled } from "./disabled-tool.ts";

export async function joinRunMeeting(
  run: RunState,
): Promise<Response | string | void> {
  // Deterministic path: meeting join URL in message → dispatch Recall bot immediately.
  // Not from the workshop: a meeting link there is project material, not a request to join.
  // Nor from a kept turn: a link in "remind me at eight to join" is the reminder's text.
  const meetingUrl = extractMeetingUrl(String(run.command_text || ""));

  if (
    run.isCarmenAgent &&
    !run.pinSkillsOnly &&
    !run.keptTurn &&
    meetingUrl &&
    !isToolDisabled(run, "join_meeting_for_client") &&
    !isBlockedInWorkshop("join_meeting_for_client", run.inWorkshop)
  ) {
    console.log(
      `[AGENT] Auto-dispatching meeting bot for URL: ${meetingUrl.slice(0, 80)}`,
    );
    const autoStart = Date.now();
    const execResult = await run.dependencies.executeTool({
      name: "join_meeting_for_client",
      args: { meeting_url: meetingUrl },
      supabase: run.supabase,
      tenantId: run.resolvedTenantId,
      userId: run.callerUserId || asUuidOrNull(run.resolvedUserId),
      callerCampaignerId: run.callerCampaignerId,
      agentId: run.agent_id,
      callerRole: run.callerRole,
      callerManagedAgencyIds: run.callerManagedAgencyIds,
      callerPhone: run.callerPhone,
      waNotify: run.wa_notify,
      surface: run.input.surface,
    });
    const metadata = toolResultMetadata(execResult);
    const finalOutput = metadata?.success
      ? String(
          metadata.message ||
            "הבוט מצטרף לפגישה. אשרו אותו בחדר ההמתנה אם נדרש.",
        )
      : `לא הצלחתי להצטרף לפגישה: ${metadata?.error || "שגיאה לא ידועה"}`;
    const executionTime = Date.now() - autoStart;

    if (run.serverConversationId && run.callerUserId) {
      const persistedMessages = [
        ...run.serverConversationHistory,
        { role: "user", content: String(run.command_text) },
        { role: "assistant", content: finalOutput },
      ].slice(-60);
      await run.supabase
        .from("ai_conversations")
        .update({
          messages: persistedMessages,
          updated_at: new Date().toISOString(),
        })
        .eq("id", run.serverConversationId)
        .eq("user_id", run.callerUserId)
        .eq("tenant_id", run.resolvedTenantId);
    }

    if (run.input.emit && finalOutput) {
      run.input.emit({ type: "token", content: finalOutput });
    }

    return new Response(
      JSON.stringify({
        success: !!metadata?.success,
        output: finalOutput,
        agent_name: run.agent.name,
        model: resolveModelId(
          run.modelOverride || run.agent.engine || "gemini-3-flash",
        ),
        execution_time_ms: executionTime,
        tools_used: ["join_meeting_for_client"],
        tool_log: [
          {
            tool: "join_meeting_for_client",
            args: { meeting_url: meetingUrl },
            result: execResult,
          },
        ],
        auto_meeting_join: true,
      }),
      {
        headers: {
          ...run.dependencies.corsHeaders,
          "Content-Type": "application/json",
        },
      },
    );
  }
}
