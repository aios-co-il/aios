/** One tenant's reminders: CRM WhatsApp per lead, the tenant's automation for the rest, then mark each sent. */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { sendCrmWhatsappToLeadAdmin } from "../_shared/crm-whatsapp-send.ts";
import type { ReminderLead, ReminderResult } from "./reminder-lead.ts";

export type SentColumn =
  "meeting_reminder_same_day_sent_at" | "meeting_reminder_day_after_sent_at";

export type TenantReminderOptions = {
  supabase: SupabaseClient;
  supabaseUrl: string;
  serviceKey: string;
  tenantId: string;
  leads: Array<ReminderLead>;
  triggerType: "meeting_same_day" | "meeting_day_after";
  sentColumn: SentColumn;
  messageFor: (lead: ReminderLead) => string;
  results: Array<ReminderResult>;
  errors: Array<string>;
};

/** Stamps the lead's sent column (the lead id is the row's own key) and records the result. */
async function markSent(
  opts: TenantReminderOptions,
  lead: ReminderLead,
  via: string,
): Promise<void> {
  const { error: updateError } = await opts.supabase
    .from("leads")
    .update({ [opts.sentColumn]: new Date().toISOString() })
    .eq("id", lead.id);
  if (updateError) {
    opts.errors.push(
      `Update error for lead ${lead.id}: ${updateError.message}`,
    );
  } else {
    opts.results.push({
      lead_id: lead.id,
      company_name: lead.company_name,
      via,
    });
  }
}

/** Hands the leads CRM WhatsApp could not reach to the tenant's meeting automation. */
async function triggerAutomation(
  opts: TenantReminderOptions,
  fallbackLeads: Array<ReminderLead>,
): Promise<void> {
  const payload = {
    trigger_type: opts.triggerType,
    tenant_id: opts.tenantId,
    leads: fallbackLeads.map((lead) => ({
      lead_id: lead.id,
      company_name: lead.company_name,
      contact_name: lead.contact_name,
      phone: lead.phone,
      meeting_date: lead.meeting_date,
      meeting_time: lead.meeting_time,
      meeting_location: lead.meeting_location,
    })),
  };
  const triggerResponse = await fetch(
    `${opts.supabaseUrl}/functions/v1/trigger-automation`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${opts.serviceKey}`,
      },
      body: JSON.stringify(payload),
    },
  );
  await triggerResponse.json().catch(() => ({}));
}

export async function processTenantReminders(
  opts: TenantReminderOptions,
): Promise<void> {
  const fallbackLeads: Array<ReminderLead> = [];
  for (const lead of opts.leads) {
    const wa = await sendCrmWhatsappToLeadAdmin({
      admin: opts.supabase,
      supabaseUrl: opts.supabaseUrl,
      serviceKey: opts.serviceKey,
      leadId: lead.id,
      message: opts.messageFor(lead),
    });
    if (wa.ok) {
      await markSent(opts, lead, "crm_whatsapp");
    } else {
      if (wa.error) {
        opts.errors.push(`CRM WA ${lead.id}: ${wa.error}`);
      }
      fallbackLeads.push(lead);
    }
  }
  if (fallbackLeads.length === 0) {
    return;
  }
  await triggerAutomation(opts, fallbackLeads);
  for (const lead of fallbackLeads) {
    await markSent(opts, lead, "automation");
  }
}
