import { replaceTemplateVariables } from "../template-variables.ts";

// Execute create task action
export async function executeCreateTask(
  supabase: any,
  config: any,
  data: any,
  tenantId: string,
) {
  const {
    task_title_template,
    task_notes_template,
    task_priority,
    task_due_days,
    default_campaigner_id,
    default_agency_id,
  } = config;

  // Get tenant slug for template variables
  const { data: tenant } = await supabase
    .from("tenants")
    .select("slug")
    .eq("id", tenantId)
    .single();

  const tenantSlug = tenant?.slug || "";

  // Replace template variables
  const title = replaceTemplateVariables(
    task_title_template || "{{company_name}} - משימה חדשה",
    data,
    tenantSlug,
  );
  const notes = task_notes_template
    ? replaceTemplateVariables(task_notes_template, data, tenantSlug)
    : null;

  // Calculate due date
  const dueDate = new Date();
  dueDate.setDate(dueDate.getDate() + (task_due_days || 0));
  const dueDateStr = dueDate.toISOString().split("T")[0];

  // Get agency - prefer from data, then from config default, then first tenant agency
  let agencyId = data.agency_id || default_agency_id || null;

  if (!agencyId) {
    const { data: agency } = await supabase
      .from("agencies")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("status", "active")
      .limit(1)
      .maybeSingle();

    agencyId = agency?.id;
  }

  if (!agencyId) {
    throw new Error("לא נמצאה סוכנות בארגון");
  }

  // Get campaigner - prefer from data, then from config default
  let campaignerId = data.campaigner_id || default_campaigner_id || null;

  // If campaigner_name provided in data, try to resolve it
  if (!campaignerId && data.campaigner_name) {
    const { data: campaigner } = await supabase
      .from("campaigners")
      .select("id, full_name")
      .eq("tenant_id", tenantId)
      .ilike("full_name", `%${data.campaigner_name}%`)
      .limit(1)
      .maybeSingle();

    if (campaigner) {
      campaignerId = campaigner.id;
    }
  }

  // Get sales person from data
  let salesPersonId = data.sales_person_id || null;

  // If sales_person_name provided in data, try to resolve it
  if (!salesPersonId && data.sales_person_name) {
    const { data: salesPerson } = await supabase
      .from("sales_people")
      .select("id, full_name")
      .eq("tenant_id", tenantId)
      .ilike("full_name", `%${data.sales_person_name}%`)
      .limit(1)
      .maybeSingle();

    if (salesPerson) {
      salesPersonId = salesPerson.id;
    }
  }

  // Resolve client by name if needed
  let clientId = data.client_id || null;
  if (!clientId && data.client_name) {
    const { data: client } = await supabase
      .from("clients")
      .select("id, name")
      .eq("tenant_id", tenantId)
      .ilike("name", `%${data.client_name}%`)
      .limit(1)
      .maybeSingle();

    if (client) {
      clientId = client.id;
    }
  }

  // Resolve lead by name if needed
  let leadId = data.lead_id || null;
  if (!leadId && data.lead_name) {
    const { data: lead } = await supabase
      .from("leads")
      .select("id, company_name")
      .eq("tenant_id", tenantId)
      .ilike("company_name", `%${data.lead_name}%`)
      .limit(1)
      .maybeSingle();

    if (lead) {
      leadId = lead.id;
    }
  }

  const taskRecord = {
    title,
    notes,
    status: "open",
    priority: task_priority || 5,
    due_date: dueDateStr,
    tenant_id: tenantId,
    agency_id: agencyId,
    campaigner_id: campaignerId,
    sales_person_id: salesPersonId,
    lead_id: leadId,
    client_id: clientId,
  };

  // Insert task
  const { data: newTask, error: insertError } = await supabase
    .from("tasks")
    .insert(taskRecord)
    .select()
    .single();

  if (insertError) {
    console.error("Error creating task:", insertError);
    throw new Error(`שגיאה ביצירת משימה: ${insertError.message}`);
  }

  return {
    success: true,
    task_id: newTask.id,
    title,
  };
}
