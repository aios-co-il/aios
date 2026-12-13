import { useState } from "react";
import { AutoReplyCard } from "./warming/AutoReplyCard";
import { CampaignList } from "./warming/CampaignList";
import { LaunchConfirmCard } from "./warming/LaunchConfirmCard";
import { NewCampaignCard } from "./warming/NewCampaignCard";
import { useWarmCampaigns } from "./warming/useWarmCampaigns";
import { useWarmDraft } from "./warming/useWarmDraft";
import { WarmingIntro } from "./warming/WarmingIntro";
import { WarmingToolbar } from "./warming/WarmingToolbar";

type Props = {
  tenantId: string;
  integrationId: string;
  displayPhone?: string;
  qualityRating?: string | null;
  initialAutoReplyEnabled?: boolean;
  initialThanksText?: string;
};

/** Warms a Meta number: opt-in template, auto reply and staged campaigns. */
export function MetaWhatsAppWarming({
  tenantId,
  integrationId,
  displayPhone,
  qualityRating,
  initialAutoReplyEnabled,
  initialThanksText,
}: Props) {
  const line = { tenantId, integrationId };
  const [thanksText, setThanksText] = useState(
    initialThanksText ||
      "תודה שפניתם אלינו. זהו מספר טלפון לשליחת לידים ועדכונים. תודה שאישרתם קבלת לידים.",
  );
  const { campaignsQuery, dispatching, runDispatchLoop, pauseCampaign } =
    useWarmCampaigns(line);
  const draft = useWarmDraft(line, runDispatchLoop);

  return (
    <section className="space-y-4 rounded-lg border bg-muted/20 p-4">
      <WarmingIntro displayPhone={displayPhone} qualityRating={qualityRating} />
      <WarmingToolbar
        {...line}
        refreshing={campaignsQuery.isFetching}
        onRefresh={() => campaignsQuery.refetch()}
      />
      <AutoReplyCard
        {...line}
        initialEnabled={initialAutoReplyEnabled}
        thanksText={thanksText}
        onThanksTextChange={setThanksText}
      />
      <NewCampaignCard
        {...line}
        thanksText={thanksText}
        creating={draft.createMutation.isPending}
        onCreate={(input) => draft.createMutation.mutate(input)}
      />
      {draft.draftCampaignId && (
        <LaunchConfirmCard
          draft={draft}
          campaignId={draft.draftCampaignId}
          dispatching={dispatching}
        />
      )}
      <CampaignList
        campaigns={campaignsQuery.data ?? []}
        dispatching={dispatching}
        onResume={runDispatchLoop}
        onPause={pauseCampaign}
      />
    </section>
  );
}
