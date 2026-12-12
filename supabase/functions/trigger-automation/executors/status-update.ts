import {
  leadStatusUpdateColumns,
  resolveStatusRecordId,
  statusUpdateTable,
} from "../../_shared/automation-status/records.ts";
import { stepDateColumns } from "../status-fanout.ts";

// Execute notification action (placeholder)
export async function executeNotification(config: any, data: any) {
  return { message: "Notification action not implemented" };
}

// Execute status update action
export async function executeStatusUpdate(
  supabase: any,
  config: any,
  data: any,
) {
  const { entity, status, status_field } = config;
  const recordId = resolveStatusRecordId(entity, data);

  if (!recordId) {
    throw new Error("No record ID provided for status update");
  }

  const table = statusUpdateTable(entity);

  // Build update object
  const updateData: any = {};

  // Update status only if provided (optional now).
  // A lead response status and a funnel stage are different columns.
  if (status) {
    if (table === "leads") {
      Object.assign(updateData, leadStatusUpdateColumns(status_field, status));
    } else {
      updateData.status = status;
    }
  }

  // Update additional date field if specified
  Object.assign(updateData, stepDateColumns(config));

  // Ensure we have something to update
  if (Object.keys(updateData).length === 0) {
    return { success: true, message: "No updates needed" };
  }

  const { data: updateResult, error } = await supabase
    .from(table)
    .update(updateData)
    .eq("id", recordId)
    .select()
    .single();

  if (error) {
    console.error(`Error updating ${table}:`, error);
    throw error;
  }

  return {
    success: true,
    entity: entity,
    recordId: recordId,
    updates: updateData,
    result: updateResult,
  };
}
