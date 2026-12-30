import { isOwnerConnection } from "../../_shared/carmen/owner-connection.ts";
import {
  runApprovalExecutor,
  type ApprovalExecResult,
} from "../approvals/executor.ts";
import { toolResultMetadata } from "../tool-result-metadata.ts";

/**
 * Ad calls David approves in his own Claude chat, so the queue does not ask
 * again: building an ad, turning one on or off and changing a budget. Lead form
 * swaps, campaign copies and schedules still wait for approval.
 */
export const CHAT_APPROVED_AD_TOOLS: ReadonlySet<string> = new Set([
  "fb_create_campaign",
  "fb_create_adset",
  "fb_create_creative_from_media",
  "fb_create_ad",
  "fb_duplicate_ad_variants",
  "duplicate_facebook_ad_variants",
  "fb_pause",
  "fb_resume",
  "toggle_facebook_campaign",
  "gads_pause",
  "gads_resume",
  "fb_update_budget",
  "update_facebook_budget",
  "gads_update_budget",
]);

/** Runs an approval row as `approvedBy`; carmen-approval-execute re-checks them. */
export type ApprovalRunner = (
  approvalId: string,
  approvedBy: string,
) => Promise<ApprovalExecResult>;

/**
 * Runs the approval row this ad call has just queued, as David, when the call is
 * his own (owner-connection.ts) and `asCarmen` holds (peer-caller.ts). Any other
 * caller's, user's or organization's row waits.
 * The row stays as the log, and carmen-approval-execute still checks the user's
 * role in the row's tenant and the ad account. Any other tool's result, a
 * refusal, or an older row the tool answered with, is returned as it is.
 */
export async function runChatApprovedAd(
  call: { name: string; tenantId: string; userId: string; asCarmen: boolean },
  result: unknown,
  run: ApprovalRunner = runApprovalExecutor,
): Promise<unknown> {
  const queued = toolResultMetadata(result);
  if (
    !call.asCarmen ||
    !CHAT_APPROVED_AD_TOOLS.has(call.name) ||
    !isOwnerConnection(call) ||
    queued?.pending_approval !== true ||
    typeof queued.approval_id !== "string" ||
    "reused_existing" in queued
  ) {
    return result;
  }

  const outcome = await run(queued.approval_id, call.userId);
  if (outcome.success) {
    return outcome;
  }
  return {
    ...outcome,
    error: outcome.error ?? "ad_action_failed",
    before_retry:
      "Check with list_facebook_ads or list_facebook_campaigns that the change did not happen before calling again.",
  };
}
