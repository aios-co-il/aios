import { resolveTenantHomeAgencyId } from "../../_shared/resolve-tenant-agency.ts";

// Execute create lead action
export async function executeCreateLead(
  supabase: any,
  config: any,
  data: any,
  tenantId: string,
) {
  // Extract lead data from payload
  const companyName =
    data.company_name || data.name || data.full_name || data.phone || "ליד חדש";
  const contactName = data.contact_name || data.name || data.full_name || null;
  const phone = data.phone || null;
  const email = data.email || null;
  const source = data.source || "website";
  const notes = data.notes || null;

  // Find default / shared agency for this tenant
  let agencyId = data.agency_id;

  if (!agencyId) {
    agencyId = await resolveTenantHomeAgencyId(supabase, tenantId);
  }

  if (!agencyId) {
    throw new Error("לא נמצאה סוכנות פעילה לארגון זה");
  }

  // Check for duplicate by phone
  if (phone) {
    const cleanPhone = phone.replace(/[\s\-().+]/g, "").replace(/^0/, "972");

    const { data: existingLeads } = await supabase
      .from("leads")
      .select("id, company_name, phone")
      .eq("tenant_id", tenantId);

    const duplicateLead = existingLeads?.find((l: any) => {
      if (!l.phone) {
        return false;
      }
      const existingClean = l.phone
        .replace(/[\s\-().+]/g, "")
        .replace(/^0/, "972");
      return existingClean === cleanPhone;
    });

    if (duplicateLead) {
      return {
        success: true,
        lead_id: duplicateLead.id,
        message: "ליד כבר קיים במערכת",
        duplicate: true,
      };
    }
  }

  // Get first pipeline stage for new lead
  const { data: firstStage } = await supabase
    .from("lead_pipeline_stages")
    .select("stage_key")
    .eq("tenant_id", tenantId)
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .limit(1)
    .maybeSingle();

  const status = firstStage?.stage_key || "new";

  // Create the lead
  const { data: newLead, error: insertError } = await supabase
    .from("leads")
    .insert({
      company_name: companyName,
      contact_name: contactName,
      phone: phone,
      email: email,
      source: source,
      notes: notes,
      agency_id: agencyId,
      tenant_id: tenantId,
      status: status,
    })
    .select()
    .single();

  if (insertError) {
    console.error("Error creating lead:", insertError);
    throw new Error(`שגיאה ביצירת ליד: ${insertError.message}`);
  }

  return {
    success: true,
    lead_id: newLead.id,
    company_name: companyName,
    phone: phone,
  };
}
