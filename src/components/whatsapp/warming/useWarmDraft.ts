import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  CONFIRM_PHRASE,
  type WarmLine,
  errorText,
  invokeWarm,
  parsePhones,
  warmCampaignsKey,
} from "./warmApi";

/** What a new draft campaign is made of. */
export type DraftInput = {
  name: string;
  audienceSource: string;
  manualPhones: string;
  thanksText: string;
};

/**
 * A draft campaign and its typed confirmation: nothing is sent until the
 * phrase and the exact recipient count match and the risk box is ticked.
 */
export function useWarmDraft(
  { tenantId, integrationId }: WarmLine,
  onLaunched: (campaignId: string) => Promise<void>,
) {
  const queryClient = useQueryClient();
  const [draftCampaignId, setDraftCampaignId] = useState<string | null>(null);
  const [draftPending, setDraftPending] = useState(0);
  const [confirmPhrase, setConfirmPhrase] = useState("");
  const [confirmCount, setConfirmCount] = useState("");
  const [understood, setUnderstood] = useState(false);

  const createMutation = useMutation({
    mutationFn: async (input: DraftInput) =>
      invokeWarm({
        action: "create_campaign",
        tenant_id: tenantId,
        integration_id: integrationId,
        name: input.name,
        audience_source: input.audienceSource,
        manual_phones: parsePhones(input.manualPhones),
        thanks_text: input.thanksText,
      }),
    onSuccess: (data) => {
      setDraftCampaignId(data.campaign?.id ?? null);
      setDraftPending(data.recipient_count ?? 0);
      setConfirmCount(String(data.recipient_count ?? 0));
      setUnderstood(false);
      setConfirmPhrase("");
      toast.success(
        `טיוטה נוצרה עם ${data.recipient_count} נמענים — נדרש אישור לפני שליחה`,
      );
      queryClient.invalidateQueries({
        queryKey: warmCampaignsKey(integrationId),
      });
    },
    onError: (e) => toast.error(errorText(e, "שגיאה")),
  });

  const launchMutation = useMutation({
    mutationFn: async () => {
      if (!draftCampaignId) {
        throw new Error("אין קמפיין");
      }
      return invokeWarm({
        action: "confirm_and_launch",
        tenant_id: tenantId,
        integration_id: integrationId,
        campaign_id: draftCampaignId,
        confirm_phrase: confirmPhrase.trim(),
        confirm_count: Number(confirmCount),
      });
    },
    onSuccess: async (data) => {
      toast.success(`הקמפיין רץ (${data.pending} ממתינים)`);
      queryClient.invalidateQueries({
        queryKey: warmCampaignsKey(integrationId),
      });
      // Kick first batches from the UI (controlled, not fire-and-forget bulk)
      await onLaunched(draftCampaignId!);
    },
    onError: (e) => toast.error(errorText(e, "אישור נכשל")),
  });

  const canLaunch = useMemo(
    () =>
      Boolean(draftCampaignId) &&
      understood &&
      confirmPhrase.trim() === CONFIRM_PHRASE &&
      Number(confirmCount) === draftPending &&
      draftPending > 0,
    [draftCampaignId, understood, confirmPhrase, confirmCount, draftPending],
  );

  return {
    draftCampaignId,
    draftPending,
    confirm: {
      phrase: confirmPhrase,
      setPhrase: setConfirmPhrase,
      count: confirmCount,
      setCount: setConfirmCount,
      understood,
      setUnderstood,
    },
    canLaunch,
    createMutation,
    launchMutation,
  };
}

/** The draft state `useWarmDraft` returns. */
export type WarmDraft = ReturnType<typeof useWarmDraft>;
