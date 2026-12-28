import {
  runApprovalExecutor,
  type ApprovalExecResult,
} from "../approvals/executor.ts";
import { toolResultMetadata } from "../tool-result-metadata.ts";

/**
 * Ad calls the owner approves in their Claude chat, so the queue does not ask
 * again: building an ad and turning one on or off. Budget changes, lead form
 * swaps, campaign copies and schedules still wait for approval.
 */
const CHAT_APPROVED_AD_TOOLS: ReadonlySet<string> = new Set([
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
]);

const COPY_TOOLS: ReadonlySet<string> = new Set([
  "fb_duplicate_ad_variants",
  "duplicate_facebook_ad_variants",
]);

/** Runs an approval row as `approvedBy`; carmen-approval-execute re-checks them. */
export type ApprovalRunner = (
  approvalId: string,
  approvedBy: string,
) => Promise<ApprovalExecResult>;

/** Whether this ad call needs no approval beyond the one given in the chat. */
export function isChatApprovedAd(
  name: string,
  args: Record<string, unknown>,
): boolean {
  // Copying an ad with a budget also changes the live campaign's budget.
  const changesBudget = COPY_TOOLS.has(name) && args.daily_budget != null;
  return CHAT_APPROVED_AD_TOOLS.has(name) && !changesBudget;
}

/**
 * Runs the approval row this ad call has just queued, as the user who asked.
 * The row stays as the log, and carmen-approval-execute still checks the user's
 * role in the row's tenant and the ad account. Any other tool's result, a
 * refusal, or an older row the tool answered with, is returned as it is.
 */
export async function runChatApprovedAd(
  call: { name: string; userId: string },
  args: Record<string, unknown>,
  result: unknown,
  run: ApprovalRunner = runApprovalExecutor,
): Promise<unknown> {
  const queued = toolResultMetadata(result);
  if (
    !isChatApprovedAd(call.name, args) ||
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
