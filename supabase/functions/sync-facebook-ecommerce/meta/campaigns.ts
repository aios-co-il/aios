import type { CampaignStatus } from "../../_shared/fbInsights.ts";

/** The ad account's campaigns by id (none when Graph answers an error). */
export async function fetchCampaignStatuses(
  adAccountId: string,
  accessToken: string,
): Promise<Record<string, CampaignStatus>> {
  const campaignsUrl = `https://graph.facebook.com/v21.0/${adAccountId}/campaigns?fields=id,name,effective_status,configured_status,objective,updated_time&limit=500&access_token=${accessToken}`;
  const campaignsResponse = await fetch(campaignsUrl);
  const campaignsData = await campaignsResponse.json();

  const campaignStatuses: Record<string, CampaignStatus> = {};
  for (const campaign of campaignsData.data || []) {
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
