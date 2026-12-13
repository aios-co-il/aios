/** The body a caller posts to webhook-task-intake. */
export interface TaskPayload {
  // For updating existing task
  action?: "create" | "update";
  task_id?: string;

  // Common fields
  tenant_slug?: string;
  tenant_id?: string;
  title?: string;
  notes?: string;
  due_date?: string;
  due_time?: string;
  priority?: number;
  status?: string;

  // Associations
  campaigner_name?: string;
  campaigner_id?: string;
  client_name?: string;
  client_id?: string;
  agency_id?: string;
  lead_name?: string;
  lead_id?: string;
  sales_person_name?: string;
  sales_person_id?: string;
}
