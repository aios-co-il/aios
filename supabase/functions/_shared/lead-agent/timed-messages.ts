import {
  loadFollowUpApprovalRequired,
  loadOutboundApprovalRequired,
} from "../carmen/approvals/load-outbound-setting.ts";
import type { DbClient } from "../supabase-clients.ts";
import { findLeadAutomations } from "./automation.ts";
import { loadOrgRules } from "./eligibility.ts";
import { sendFollowUps } from "./follow-ups.ts";
import { sendMeetingReminders } from "./meeting-reminders.ts";

/** Timed messages per org in one run, every 10 minutes: a burst can get a line blocked. */
const MAX_PER_RUN = 5;

/** What came of the org's timed messages: `failed` ones are in the automation's run history. */
export type TimedResult = {
  reminders: number;
  followUps: number;
  failed: number;
};

/**
 * Sends one org's timed messages: tomorrow's meeting reminders first, then follow-ups to leads who
 * never answered the first message. Empty texts are off. Throws when a read or a claim fails.
 */
export async function sendTimedMessages(
  db: DbClient,
  tenantId: string,
  now: number,
  fetchImpl: typeof fetch = fetch,
): Promise<TimedResult> {
  const automations = await findLeadAutomations(db, tenantId);
  const reminding = automations.find((one) => one.meetingReminder);
  // Follow-ups continue the first message, so they belong to the automation that sends it.
  const greeting = automations.find((one) => one.firstMessage);
  const following = greeting?.followUps.some(Boolean) ? greeting : null;
  const result: TimedResult = { reminders: 0, followUps: 0, failed: 0 };
  if (!reminding && !following) {
    return result;
  }
  const [needsApproval, followUpsNeedApproval, rules] = await Promise.all([
    loadOutboundApprovalRequired(db, tenantId),
    loadFollowUpApprovalRequired(db, tenantId),
    loadOrgRules(db, tenantId),
  ]);
  const shared = { db, tenantId, needsApproval, rules, fetchImpl, now };
  if (reminding) {
    const tried = await sendMeetingReminders(
      { ...shared, automation: reminding },
      MAX_PER_RUN,
    );
    result.failed = tried.filter((one) => one === "failed").length;
    result.reminders = tried.length - result.failed;
  }
  if (following) {
    const tried = await sendFollowUps(
      {
        ...shared,
        needsApproval: needsApproval || followUpsNeedApproval,
        automation: following,
      },
      MAX_PER_RUN - result.reminders - result.failed,
    );
    const failed = tried.filter((one) => one === "failed").length;
    result.failed += failed;
    result.followUps = tried.length - failed;
  }
  return result;
}
