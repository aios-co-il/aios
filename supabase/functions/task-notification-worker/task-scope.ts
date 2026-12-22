// Reading one task, and who should hear about it: the creator's profile and
// roles decide self, peer or managed assignment.
import { taskNotificationScope } from "./schedule.ts";
import { TASK_COLUMNS, type TaskRow, type WorkerClient } from "./task-row.ts";

/** The task with this id, or null. */
export async function fetchTask(supabase: WorkerClient, taskId: string) {
  const { data, error } = await supabase
    .from("tasks")
    .select(TASK_COLUMNS)
    .eq("id", taskId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data as TaskRow | null;
}

/** Self, peer or managed assignment, from the creator's profile and roles. */
export async function notificationScope(supabase: WorkerClient, task: TaskRow) {
  if (!task.created_by) {
    return {
      isSelfAssigned: false,
      shouldNotifyAssignee: false,
      isManagedAssignment: false,
    };
  }

  const [
    { data: creatorProfile, error: profileError },
    { data: creatorRoles, error: rolesError },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("campaigner_id,sales_person_id")
      .eq("id", task.created_by)
      .maybeSingle(),
    supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", task.created_by)
      .or(`tenant_id.eq.${task.tenant_id},tenant_id.is.null`),
  ]);
  if (profileError) {
    throw profileError;
  }
  if (rolesError) {
    throw rolesError;
  }

  return taskNotificationScope({
    taskCampaignerId: task.campaigner_id,
    taskSalesPersonId: task.sales_person_id,
    creatorCampaignerId: creatorProfile?.campaigner_id || null,
    creatorSalesPersonId: creatorProfile?.sales_person_id || null,
    creatorRoles: (creatorRoles || []).map((row) => String(row.role)),
    hasCreator: true,
  });
}
