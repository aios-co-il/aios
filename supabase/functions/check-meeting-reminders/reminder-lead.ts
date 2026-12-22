/** A lead with a meeting, the reminder texts it gets, and leads grouped by tenant. */

export type ReminderLead = {
  id: string;
  company_name: string | null;
  contact_name: string | null;
  phone: string | null;
  tenant_id: string | null;
  meeting_date: string | null;
  meeting_time: string | null;
  meeting_location: string | null;
};

export type ReminderResult = {
  lead_id: string;
  company_name: string | null;
  via: string;
};

export const REMINDER_LEAD_COLUMNS =
  "id, company_name, contact_name, phone, tenant_id, meeting_date, meeting_time, meeting_location";

export function sameDayMessage(lead: ReminderLead): string {
  const name = lead.contact_name || lead.company_name || "";
  const hello = name ? `היי ${name}, ` : "";
  const time = lead.meeting_time || "";
  const where = lead.meeting_location ? ` (${lead.meeting_location})` : "";
  return `${hello}תזכורת: היום יש לך פגישה בשעה ${time}${where}.`.trim();
}

export function dayAfterMessage(lead: ReminderLead): string {
  const name = lead.contact_name || lead.company_name || "";
  const hello = name ? `היי ${name}, ` : "";
  const when = [lead.meeting_date, lead.meeting_time].filter(Boolean).join(" ");
  const where = lead.meeting_location ? ` (${lead.meeting_location})` : "";
  return `${hello}תזכורת: נקבעה לך פגישה ל-${when}${where}.`.trim();
}

/** Leads by tenant; a lead without a tenant gets no reminder. */
export function leadsByTenant(
  leads: Array<ReminderLead>,
): Record<string, Array<ReminderLead>> {
  const byTenant: Record<string, Array<ReminderLead>> = {};
  for (const lead of leads) {
    if (!lead.tenant_id) {
      continue;
    }
    if (!byTenant[lead.tenant_id]) {
      byTenant[lead.tenant_id] = [];
    }
    byTenant[lead.tenant_id].push(lead);
  }
  return byTenant;
}
