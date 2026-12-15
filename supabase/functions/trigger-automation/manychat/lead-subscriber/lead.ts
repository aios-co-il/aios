/** The lead the step links to ManyChat (`data.id`, else `data.lead_id`). */
export async function readSubscriberLead(
  supabase: any,
  data: any,
  tenantId: string,
) {
  let leadRecord: any = null;
  const leadId = data.id || data.lead_id;
  if (leadId && tenantId) {
    const { data: lead } = await supabase
      .from("leads")
      .select(
        "id, manychat_subscriber_id, contact_name, company_name, phone, email",
      )
      .eq("id", leadId)
      .eq("tenant_id", tenantId)
      .single();
    leadRecord = lead;
  }
  if (!leadRecord) {
    throw new Error("לא נמצא ליד עם נתונים");
  }
  return leadRecord;
}

/** Saves a subscriber id, or a sync marker, on the lead. */
export async function saveLeadSubscriberId(
  supabase: any,
  leadId: string,
  value: string,
  tenantId: string,
): Promise<void> {
  await supabase
    .from("leads")
    .update({ manychat_subscriber_id: value })
    .eq("id", leadId)
    .eq("tenant_id", tenantId);
}

export function leadPhoneCandidates(contactPhone: string): Array<string> {
  const cleanPhone = contactPhone.replace(/\D/g, "");
  const last9Digits = cleanPhone.slice(-9);
  return [
    `+972${last9Digits}`,
    `972${last9Digits}`,
    `0${last9Digits}`,
    cleanPhone,
    contactPhone.replace(/[\s\-()]/g, ""),
  ];
}
