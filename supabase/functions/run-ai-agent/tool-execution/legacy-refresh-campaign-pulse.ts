import { readPulsePayload } from "../pulse-refresh/result.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import type { ToolExecutor } from "./route.ts";
import { executeRefreshCampaignPulseTool } from "../executors/refresh-campaign-pulse.ts";

export function legacyRefreshCampaignPulseRoute(
  args: Record<string, unknown>,
  context: ToolExecutionContext,
  executeTool: ToolExecutor,
): unknown {
  const {
    supabase,
    tenantId,
    userId,
    callerCampaignerId,
    agentId,
    callerRole,
    callerManagedAgencyIds,
    callerPhone,
    waNotify,
    surface,
    conversationId,
  } = context;

  return executeRefreshCampaignPulseTool(
    args as Parameters<typeof executeRefreshCampaignPulseTool>[0],
    context,
    async (pulseArgs) =>
      readPulsePayload(
        await executeTool({
          name: "get_latest_campaign_pulse",
          args: pulseArgs,
          supabase,
          tenantId,
          userId,
          callerCampaignerId,
          agentId,
          callerRole,
          callerManagedAgencyIds,
          callerPhone,
          waNotify,
          surface,
          conversationId,
        }),
      ),
  );
}
