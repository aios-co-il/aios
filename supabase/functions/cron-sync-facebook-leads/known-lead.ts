/**
 * Whether a Facebook lead was already imported into the tenant (its leadgen id
 * in a lead's notes, either format) or deleted there before.
 */
export async function isKnownLead(
  supabase: any,
  tenantId: string,
  leadgenId: string,
): Promise<boolean> {
  const { data: existingLeads } = await supabase
    .from("leads")
    .select("id")
    .eq("tenant_id", tenantId)
    .or(
      `notes.ilike.%leadgen_id: ${leadgenId}%,notes.ilike.%Facebook Lead ID: ${leadgenId}%`,
    )
    .limit(1);

  if (existingLeads && existingLeads.length > 0) {
    return true;
  }

  // Check if this lead was previously deleted
  const { data: deletedLead } = await supabase
    .from("deleted_facebook_leads")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("leadgen_id", leadgenId)
    .limit(1);

  return !!(deletedLead && deletedLead.length > 0);
}
