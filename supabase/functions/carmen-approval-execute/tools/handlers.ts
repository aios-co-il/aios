import { corsHeaders } from "../http.ts";
import { handlePulseTargetApproval } from "../pulse-target-approval.ts";
import { recordAttempt, type ApprovalRun, type ToolHandler } from "../run.ts";
import { deleteAutomation, toggleAutomation } from "./automation-mutations.ts";
import {
  cancelBroadcast,
  scheduleBroadcast,
  sendBroadcastNow,
} from "./broadcasts.ts";
import { createAutomation } from "./create-automation.ts";
import { editAutomation } from "./edit-automation.ts";
import { deleteExpensePayment, recordExpensePayment } from "./expenses.ts";
import {
  duplicateFacebookCampaign,
  toggleFacebookCampaign,
} from "./facebook-campaigns.ts";
import {
  createOneTimeIncome,
  deleteIncomePayment,
  deleteOneTimeIncome,
  recordIncomePayment,
} from "./incomes.ts";
import { sendLeadMessage } from "./lead-message.ts";
import { releaseFollowUp } from "./release-follow-up.ts";
import { updateClientRetainer } from "./retainer.ts";
import { scheduleCampaignToggle } from "./schedule-campaign-toggle.ts";

/** Accounting writes (AccountingIntegrations tables): a throw records { error } as failed. */
function accounting(
  write: (run: ApprovalRun) => Promise<unknown>,
): ToolHandler {
  return (run) => recordAttempt(run, () => write(run));
}

/**
 * Tools this function runs itself, by tool_name. Other rows go to run-ai-agent
 * (agent_direct_tool) or to the edge function routes.ts names.
 */
export const TOOL_HANDLERS: Record<string, ToolHandler> = {
  schedule_campaign_toggle: scheduleCampaignToggle,
  // Reached from Carmen's "כן" and from the approvals page, after the approver
  // gate and claimForRun (set_pulse_target is in CARMEN_EXECUTOR_TOOLS).
  set_pulse_target: (run) =>
    handlePulseTargetApproval(
      run.supabase,
      run.row,
      run.approvalId,
      run.approvedBy || null,
      corsHeaders,
    ),
  create_automation: createAutomation,
  send_lead_message: sendLeadMessage,
  release_follow_up: releaseFollowUp,
  send_broadcast_now: sendBroadcastNow,
  schedule_broadcast: scheduleBroadcast,
  cancel_broadcast: cancelBroadcast,
  toggle_facebook_campaign: toggleFacebookCampaign,
  duplicate_facebook_campaign: duplicateFacebookCampaign,
  toggle_automation: toggleAutomation,
  delete_automation: deleteAutomation,
  edit_automation: editAutomation,
  create_one_time_income: accounting(createOneTimeIncome),
  delete_one_time_income: accounting(deleteOneTimeIncome),
  record_income_payment: accounting(recordIncomePayment),
  delete_income_payment: accounting(deleteIncomePayment),
  record_expense_payment: accounting(recordExpensePayment),
  delete_expense_payment: accounting(deleteExpensePayment),
  update_client_retainer: accounting(updateClientRetainer),
};
