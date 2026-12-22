import { deliver, logDelivery } from "./deliver.ts";
import { firstMessageText } from "./greeting.ts";
import { LEAD_COLUMNS, type LeadCard } from "./lead.ts";
import { deliveryTo, isNotRelevant, type OrgRun } from "./org-run.ts";
import { isBookingSettled, meetingDay, reminderDates } from "./schedule.ts";

/**
 * Reminds the org's leads of a meeting the day before it (Sunday's on Friday), once per meeting
 * date, up to `limit` of them. A meeting moved to another date is reminded of again.
 */
export async function sendMeetingReminders(
  run: OrgRun,
  limit: number,
): Promise<number> {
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
  let count = 0;
  for (const lead of data) {
    if (count >= limit) {
      break;
    }
    if (
      lead.agent_meeting_reminder_for !== lead.meeting_date &&
      isBookingSettled(lead.meeting_set_date, run.now) &&
      !isNotRelevant(run, lead)
    ) {
      count += (await remind(run, lead)) ? 1 : 0;
    }
  }
  return count;
}

async function remind(run: OrgRun, lead: LeadCard): Promise<boolean> {
  const target = await deliveryTo(run, lead);
  if (!target || !(await claimReminder(run, lead))) {
    return false;
  }
  const { message, missing } = reminderText(
    run.automation.meetingReminder ?? "",
    lead,
    run.now,
  );
  if (missing.length > 0) {
    const error = `חסר בכרטיס הליד: ${missing.join(", ")}`;
    await logDelivery("meeting", target, { error }, run.now);
    return false;
  }
  await deliver("meeting", { ...target, message }, run.needsApproval, run.now);
  return true;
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
    .eq("tenant_id", tenantId);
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
