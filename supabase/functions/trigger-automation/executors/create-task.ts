import { replaceTemplateVariables } from "../template-variables.ts";
import { taskAgencyId, taskLinks } from "./create-task/people.ts";

/** The tenant's slug, for links in the task's templates. */
async function tenantSlugOf(supabase: any, tenantId: string): Promise<string> {
  const { data: tenant } = await supabase
    .from("tenants")
    .select("slug")
    .eq("id", tenantId)
    .single();
  return tenant?.slug || "";
}

/** Today plus `days`, as YYYY-MM-DD. */
function dueDateIn(days: number | undefined): string {
  const dueDate = new Date();
  dueDate.setDate(dueDate.getDate() + (days || 0));
  return dueDate.toISOString().split("T")[0];
}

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

  const tenantSlug = await tenantSlugOf(supabase, tenantId);
  const title = replaceTemplateVariables(
    task_title_template || "{{company_name}} - משימה חדשה",
    data,
    tenantSlug,
  );
  const notes = task_notes_template
    ? replaceTemplateVariables(task_notes_template, data, tenantSlug)
    : null;
  const dueDateStr = dueDateIn(task_due_days);

  const agencyId = await taskAgencyId(
    supabase,
    data,
    default_agency_id,
    tenantId,
  );
  const links = await taskLinks(
    supabase,
    data,
    default_campaigner_id,
    tenantId,
  );

  const taskRecord = {
    title,
    notes,
    status: "open",
    priority: task_priority || 5,
    due_date: dueDateStr,
    tenant_id: tenantId,
    agency_id: agencyId,
    campaigner_id: links.campaignerId,
    sales_person_id: links.salesPersonId,
    lead_id: links.leadId,
    client_id: links.clientId,
  };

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
