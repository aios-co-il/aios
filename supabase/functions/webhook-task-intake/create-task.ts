import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { resolveTenantHomeAgencyId } from "../_shared/resolve-tenant-agency.ts";
import { triggerInboundTask } from "./create-automation.ts";
import { resolveCreateTenant } from "./create-tenant.ts";
import { resolveTaskLinks } from "./name-lookups.ts";
import { json } from "./respond.ts";
import type { TaskPayload } from "./task-payload.ts";

/** action "create": insert the task in the caller's tenant, then fire inbound_webhook_task. */
export async function createTask(
  supabase: SupabaseClient,
  payload: TaskPayload,
): Promise<Response> {
  if (!payload.title) {
    return json(
      { success: false, error: "Missing required field: title" },
      400,
    );
  }

  const tenantId = await resolveCreateTenant(supabase, payload);
  if (tenantId instanceof Response) {
    return tenantId;
  }

  // Find agency if not provided: owned default → first owned → shared-in
  let agencyId: string | null = payload.agency_id || null;
  if (!agencyId) {
    agencyId = await resolveTenantHomeAgencyId(supabase, tenantId);
  }

  const links = await resolveTaskLinks(supabase, tenantId, payload);

  const taskRecord = {
    title: payload.title,
    notes: payload.notes || null,
    due_date: payload.due_date || null,
    due_time: payload.due_time || null,
    priority: payload.priority || 5,
    status: payload.status || "open",
    tenant_id: tenantId,
    agency_id: agencyId,
    campaigner_id: links.campaignerId,
    client_id: links.clientId,
    lead_id: links.leadId,
    sales_person_id: links.salesPersonId,
  };

  const { data: task, error } = await supabase
    .from("tasks")
    .insert(taskRecord)
    .select()
    .single();

  if (error) {
    console.error("❌ Error inserting task:", error);
    return json(
      {
        success: false,
        error: "Failed to create task",
        details: error.message,
        code: error.code,
      },
      500,
    );
  }

  if (tenantId) {
    await triggerInboundTask(task, payload, links, agencyId, tenantId);
  }

  // Note: task_assigned Carmen WhatsApp is fired by trg_notify_task_notification_worker only.
  // on public.tasks (AFTER INSERT OR UPDATE OF campaigner_id). Do not invoke it
  // from here to avoid duplicate notifications.

  return json(
    {
      success: true,
      task_id: task.id,
      message: "Task created successfully",
      matched: {
        campaigner: !!links.campaignerId,
        client: !!links.clientId,
        lead: !!links.leadId,
        sales_person: !!links.salesPersonId,
      },
    },
    200,
  );
}
