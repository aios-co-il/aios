import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  type Campaign,
  type WarmLine,
  errorText,
  invokeWarm,
  warmCampaignsKey,
} from "./warmApi";

/** The line's campaign list and the controlled batch dispatch loop. */
export function useWarmCampaigns({ tenantId, integrationId }: WarmLine) {
  const queryClient = useQueryClient();
  const [dispatching, setDispatching] = useState(false);

  const campaignsQuery = useQuery({
    queryKey: warmCampaignsKey(integrationId),
    queryFn: async () => {
      const data = await invokeWarm({
        action: "list_campaigns",
        tenant_id: tenantId,
        integration_id: integrationId,
      });
      return (data.campaigns ?? []) as Array<Campaign>;
    },
  });

  /** Sends small batches from the UI until done, capped or 40 rounds. */
  async function runDispatchLoop(campaignId: string) {
    setDispatching(true);
    try {
      await dispatchRounds({ tenantId, integrationId }, campaignId);
    } catch (e) {
      toast.error(errorText(e, "שגיאה בשליחה"));
    } finally {
      setDispatching(false);
      queryClient.invalidateQueries({
        queryKey: warmCampaignsKey(integrationId),
      });
    }
  }

  /** Pauses a running campaign and reloads the list. */
  async function pauseCampaign(campaignId: string) {
    await invokeWarm({
      action: "pause_campaign",
      tenant_id: tenantId,
      integration_id: integrationId,
      campaign_id: campaignId,
    });
    campaignsQuery.refetch();
  }

  return { campaignsQuery, dispatching, runDispatchLoop, pauseCampaign };
}

/** Runs up to 40 batches 15 seconds apart, stopping at the daily cap or the end. */
async function dispatchRounds(
  { tenantId, integrationId }: WarmLine,
  campaignId: string,
) {
  for (let i = 0; i < 40; i++) {
    const data = await invokeWarm({
      action: "dispatch_batch",
      tenant_id: tenantId,
      integration_id: integrationId,
      campaign_id: campaignId,
      batch_size: 3,
    });
    if (data.paused_daily_cap) {
      toast.message("הגעתם לתקרת היום — המשיכו מחר");
      return;
    }
    if (data.completed || (data.pending_left ?? 0) === 0) {
      toast.success("קמפיין החימום הסתיים");
      return;
    }
    await new Promise((r) => setTimeout(r, 15000));
  }
}
