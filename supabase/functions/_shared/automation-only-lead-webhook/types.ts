/** The HTTP answer the automation-only lead webhook gives its caller. */
export type AutomationOnlyLeadResult = {
  status: number;
  body: Record<string, unknown>;
};

/** The answer for a lead already handled: success, nothing triggered. */
export const duplicateLead = (skipped: string): AutomationOnlyLeadResult => ({
  status: 200,
  body: {
    success: true,
    duplicate: true,
    skipped,
    crm_lead_created: false,
  },
});
