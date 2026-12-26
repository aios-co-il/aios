import { toolResultMetadata } from "../tool-result-metadata.ts";
import type { RunState } from "./state.ts";
import { pulseSurfacePrefersWhatsAppDigest } from "../../_shared/campaign-pulse.ts";
import { asUuidOrNull } from "../../_shared/uuid.ts";
import { resolveModelId } from "../../_shared/models.ts";
import { isToolDisabled } from "./disabled-tool.ts";

export async function answerRunCachedPulse(
  run: RunState,
): Promise<Response | string | void> {
  // Deterministic path: WhatsApp pulse request → return colorful cached digest verbatim.
  // executeTool narrows it to the caller's clients (client-scope.ts), so an
  // unidentified sender gets no client's pulse (AIO-248).
  if (
    run.isCarmenAgent &&
    run.isStoredPulseRequest &&
    !isToolDisabled(run, "get_latest_campaign_pulse") &&
    pulseSurfacePrefersWhatsAppDigest(run.input.surface)
  ) {
    console.log(
      "[AGENT] Auto-returning cached campaign pulse digest for WhatsApp",
    );
    const autoStart = Date.now();
    const pulseResult = await run.dependencies.executeTool({
      name: "get_latest_campaign_pulse",
      args: {},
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
    const metadata = toolResultMetadata(pulseResult);
    const digest =
      typeof metadata?.whatsapp_digest === "string"
        ? metadata.whatsapp_digest.trim()
        : "";
    const finalOutput =
      digest || "אין בדיקת דופק זמינה כרגע — נסה שוב אחרי הסנכרון הבא.";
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
        success: !!digest,
        output: finalOutput,
        agent_name: run.agent.name,
        model: resolveModelId(
          run.modelOverride || run.agent.engine || "gemini-3-flash",
        ),
        execution_time_ms: executionTime,
        tools_used: ["get_latest_campaign_pulse"],
        tool_log: [
          {
            tool: "get_latest_campaign_pulse",
            args: {},
            result: pulseResult,
          },
        ],
        auto_pulse_digest: true,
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
