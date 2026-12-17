export type GoogleMutation = {
  mutateOperations: Array<{
    campaignOperation?: {
      update: { resourceName: string; status: string };
      updateMask: string;
    };
    campaignBudgetOperation?: {
      update: { resourceName: string; amountMicros: string };
      updateMask: string;
    };
  }>;
};
export type GoogleActionResult = {
  campaign_id?: unknown;
  status?: string;
  daily_budget?: unknown;
};
