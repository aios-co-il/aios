import { deliver, logDelivery, type DeliveryResult } from "./deliver.ts";
import { isNotRelevant } from "./eligibility.ts";
import { firstMessageText } from "./greeting.ts";
import { LEAD_COLUMNS, type LeadCard } from "./lead.ts";
import { deliveryTo, type OrgRun } from "./org-run.ts";
import { isBookingSettled, meetingDay, reminderDates } from "./schedule.ts";

/**
 * Reminds the org's leads of a meeting the day before it (Sunday's on Friday), once per meeting
 * date, at most `limit` attempts. A meeting moved to another date is reminded of again.
 */
export async function sendMeetingReminders(
  run: OrgRun,
  limit: number,
): Promise<Array<DeliveryResult>> {
  const { data, error } = await run.db
    .from("leads")
    .select(LEAD_COLUMNS)
    .eq("tenant_id", run.tenantId)
    .is("archived_at", null)
    .in("meeting_date", reminderDates(run.now))
    .limit(500);
  if (error) {
    throw new Error(`lead agent: meetings: ${error.message}`);
  }
  const tried: Array<DeliveryResult> = [];
  for (const lead of data) {
    if (tried.length >= limit) {
      break;
    }
    const result = isDue(run, lead) ? await remind(run, lead) : null;
    if (result) {
      tried.push(result);
    }
  }
  return tried;
}

/** Is it time to remind this lead, by what the card says? */
function isDue({ rules, now }: OrgRun, lead: LeadCard): boolean {
  return (
    reminderDates(now).includes(lead.meeting_date ?? "") &&
    lead.agent_meeting_reminder_for !== lead.meeting_date &&
    isBookingSettled(lead.meeting_set_date, now) &&
    !isNotRelevant(rules, lead)
  );
}

async function remind(
  run: OrgRun,
  card: LeadCard,
): Promise<DeliveryResult | null> {
  const target = await deliveryTo(run, card);
  // From here on only the card just read: its meeting is checked, claimed, written and approved.
  const lead = target?.lead;
  if (!target || !lead || !isDue(run, lead)) {
    return null;
  }
  if (!(await claimReminder(run, lead))) {
    return null;
  }
  const { message, missing } = reminderText(
    run.automation.meetingReminder ?? "",
    lead,
    run.now,
  );
  if (missing.length > 0) {
    const error = `חסר בכרטיס הליד: ${missing.join(", ")}`;
    await logDelivery("meeting", target, { error }, run.now);
    return "failed";
  }
  const delivery = { ...target, message };
  return await deliver("meeting", delivery, run.needsApproval, run.now, () =>
    releaseReminder(run, lead),
  );
}

/** The org's text with the lead's name and meeting, and what the text needs but the card lacks. */
export function reminderText(
  template: string,
  lead: Pick<
    LeadCard,
    "contact_name" | "meeting_date" | "meeting_time" | "meeting_location"
  >,
  now: number,
): { message: string; missing: Array<string> } {
  const values: Record<string, { label: string; value: string | undefined }> = {
    date: {
      label: "תאריך פגישה",
      value: lead.meeting_date ? meetingDay(lead.meeting_date, now) : undefined,
    },
    time: { label: "שעת פגישה", value: lead.meeting_time?.trim() },
    location: { label: "מקום פגישה", value: lead.meeting_location?.trim() },
  };
  const missing: Array<string> = [];
  const message = firstMessageText(template, lead.contact_name).replace(
    /\{\{\s*(date|time|location)\s*\}\}/g,
    (_match, key: string) => {
      const { label, value } = values[key];
      if (!value) {
        missing.push(label);
      }
      return value ?? "";
    },
  );
  return { message, missing };
}

/** Marks this meeting date as reminded, once: a run at the same moment finds it taken. */
async function claimReminder(
  { db, tenantId }: OrgRun,
  lead: LeadCard,
): Promise<boolean> {
  const claim = db
    .from("leads")
    .update({ agent_meeting_reminder_for: lead.meeting_date })
    .eq("id", lead.id)
    .eq("tenant_id", tenantId)
    .eq("meeting_date", lead.meeting_date ?? "");
  const before = lead.agent_meeting_reminder_for;
  const { data, error } = await (
    before
      ? claim.eq("agent_meeting_reminder_for", before)
      : claim.is("agent_meeting_reminder_for", null)
  ).select("id");
  if (error) {
    throw new Error(`lead agent: reminder claim: ${error.message}`);
  }
  return data.length > 0;
}

/**
 * Takes the mark back after the draft could not be queued, so a later run tries again. Only its own:
 * a run that reminded of the meeting's new date meanwhile keeps its mark.
 */
async function releaseReminder(
  { db, tenantId }: OrgRun,
  lead: LeadCard,
): Promise<void> {
  const { error } = await db
    .from("leads")
    .update({ agent_meeting_reminder_for: lead.agent_meeting_reminder_for })
    .eq("id", lead.id)
    .eq("tenant_id", tenantId)
    .eq("agent_meeting_reminder_for", lead.meeting_date ?? "");
  if (error) {
    console.error("[lead-agent] reminder claim not released", {
      leadId: lead.id,
      error: error.message,
    });
  }
}
