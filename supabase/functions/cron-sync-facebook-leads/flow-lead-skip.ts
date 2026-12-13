// Whether a flow form's lead was already handled: intake claimed, processed
// by this flow, claimed for this automation, claimed now by another run, or
// deleted in the tenant. Claims the intake when none of these hold.
import {
  claimFacebookLeadIntake,
  wasFacebookLeadAutomationClaimed,
  wasFacebookLeadIntakeClaimed,
} from "../_shared/facebook-lead-dedup.ts";
import type { FlowForm } from "./flow-forms.ts";

export async function isSkippedFlowLead(
  supabase: any,
  info: FlowForm,
  leadgenId: string,
): Promise<boolean> {
  if (
    await wasFacebookLeadIntakeClaimed(supabase, {
      tenantId: info.tenantId,
      leadgenId,
    })
  ) {
    return true;
  }

  // Dedup check: first check flow_processed_leads table (per-flow dedup)
  const { data: alreadyProcessed } = await supabase
    .from("flow_processed_leads")
    .select("id")
    .eq("automation_id", info.automationId)
    .eq("leadgen_id", leadgenId)
    .limit(1);
  if (alreadyProcessed && alreadyProcessed.length > 0) {
    return true;
  }

  if (
    await wasFacebookLeadAutomationClaimed(supabase, {
      tenantId: info.tenantId,
      automationId: info.automationId,
      leadgenId,
    })
  ) {
    return true;
  }

  const intake = await claimFacebookLeadIntake(supabase, {
    tenantId: info.tenantId,
    leadgenId,
    formId: info.formId,
  });
  if (intake.duplicate) {
    return true;
  }

  // Check deleted
  const { data: deleted } = await supabase
    .from("deleted_facebook_leads")
    .select("id")
    .eq("tenant_id", info.tenantId)
    .eq("leadgen_id", leadgenId)
    .limit(1);
  return !!(deleted && deleted.length > 0);
}
