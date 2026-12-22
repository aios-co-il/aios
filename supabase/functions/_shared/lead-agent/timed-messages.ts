import { loadOutboundApprovalRequired } from "../carmen/approvals/load-outbound-setting.ts";
import { notRelevantStatusKeys } from "../leads/not-relevant.ts";
import type { DbClient } from "../supabase-clients.ts";
import { findLeadAutomations } from "./automation.ts";
import { sendFollowUps } from "./follow-ups.ts";
import { sendMeetingReminders } from "./meeting-reminders.ts";

/** Timed messages per org in one run, every 10 minutes: a burst can get a line blocked. */
const MAX_PER_RUN = 5;

/** How many timed messages went out, or into the approval queue. */
export type TimedResult = { reminders: number; followUps: number };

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
  const result: TimedResult = { reminders: 0, followUps: 0 };
  if (!reminding && !following) {
    return result;
  }
  const [needsApproval, notRelevant] = await Promise.all([
    loadOutboundApprovalRequired(db, tenantId),
    loadNotRelevant(db, tenantId),
  ]);
  const shared = { db, tenantId, needsApproval, notRelevant, fetchImpl, now };
  if (reminding) {
    result.reminders = await sendMeetingReminders(
      { ...shared, automation: reminding },
      MAX_PER_RUN,
    );
  }
  if (following) {
    result.followUps = await sendFollowUps(
      { ...shared, automation: following },
      MAX_PER_RUN - result.reminders,
    );
  }
  return result;
}

async function loadNotRelevant(
  db: DbClient,
  tenantId: string,
): Promise<Array<string>> {
  const { data, error } = await db
    .from("lead_statuses")
    .select("status_key, label")
    .eq("tenant_id", tenantId);
  if (error) {
    throw new Error(`lead agent: response statuses: ${error.message}`);
  }
  return notRelevantStatusKeys(data);
}
