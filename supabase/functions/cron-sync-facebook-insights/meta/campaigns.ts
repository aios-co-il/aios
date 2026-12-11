import type { CampaignStatus } from "../../_shared/fbInsights.ts";

type GraphCampaign = {
  id: string;
  name: string;
  effective_status: string;
  configured_status: string;
  objective?: string | null;
  updated_time?: string | null;
};

/** The account's campaigns by id, with the statuses the alerts read. */
export async function fetchCampaignStatuses(
  adAccountId: string,
  accessToken: string,
): Promise<Record<string, CampaignStatus>> {
  const campaignsUrl = `https://graph.facebook.com/v21.0/${adAccountId}/campaigns?fields=id,name,effective_status,configured_status,objective,updated_time&limit=500&access_token=${accessToken}`;
  const campaignsResponse = await fetch(campaignsUrl);
  const campaignsData: { data?: Array<GraphCampaign> } =
    await campaignsResponse.json();

  const campaignStatuses: Record<string, CampaignStatus> = {};
  for (const campaign of campaignsData.data ?? []) {
    campaignStatuses[campaign.id] = {
      id: campaign.id,
      name: campaign.name,
      effective_status: campaign.effective_status,
      configured_status: campaign.configured_status,
      objective: campaign.objective || null,
      updated_time: campaign.updated_time || null,
    };
  }
  return campaignStatuses;
}
