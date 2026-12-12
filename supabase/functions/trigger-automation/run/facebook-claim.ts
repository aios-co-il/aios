import {
  claimFacebookLeadAutomationRun,
  releaseFacebookLeadAutomationRun,
} from "../../_shared/facebook-lead-dedup.ts";

/** This run's hold on a Facebook lead, so one lead runs an automation once. */
export class FacebookLeadClaim {
  private inserted = false;

  constructor(
    private readonly supabase: any,
    private readonly tenantId: string,
    private readonly automationId: string,
    private readonly leadgenId: string | undefined,
  ) {}

  /** Claims the lead; true when another run already holds it. */
  async isDuplicate(payloadData: any): Promise<boolean> {
    const claim = await claimFacebookLeadAutomationRun(this.supabase, {
      tenantId: this.tenantId,
      automationId: this.automationId,
      leadgenId: this.leadgenId,
      formId: payloadData?.facebook_form_id,
      clientId: payloadData?.client_id,
    });
    if (claim.duplicate) {
      return true;
    }
    this.inserted = claim.inserted;
    return false;
  }

  /** Lets the lead go again when this run claimed it and did not finish. */
  async release() {
    if (!this.inserted || !this.leadgenId) {
      return;
    }
    await releaseFacebookLeadAutomationRun(this.supabase, {
      tenantId: this.tenantId,
      automationId: this.automationId,
      leadgenId: this.leadgenId,
    });
    this.inserted = false;
  }
}
