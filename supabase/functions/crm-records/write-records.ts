import type { RecordCall } from "./call.ts";
import { jsonResponse } from "./http.ts";

/** POST: a new row, filed under the caller's tenant. */
export async function createRecord(call: RecordCall): Promise<Response> {
  const { table_id, data, agency_id } = call.body;
  if (!table_id || !data) {
    return jsonResponse({ error: "table_id and data required" }, 400);
  }
  const { data: record, error } = await call.db
    .from("crm_records")
    .insert({
      table_id,
      tenant_id: call.tenantId,
      agency_id: agency_id || null,
      data,
      created_by: call.userId,
    })
    .select()
    .single();
  if (error) {
    throw error;
  }
  return jsonResponse(record, 201);
}

/** PATCH: merges data into one of the caller's tenant's rows. */
export async function updateRecord(call: RecordCall): Promise<Response> {
  const { record_id, data } = call.body;
  if (!record_id || !data) {
    return jsonResponse({ error: "record_id and data required" }, 400);
  }
  const { data: existing } = await call.db
    .from("crm_records")
    .select("data, tenant_id")
    .eq("id", record_id)
    .single();
  if (!existing || existing.tenant_id !== call.tenantId) {
    return jsonResponse({ error: "Record not found" }, 404);
  }
  const { data: record, error } = await call.db
    .from("crm_records")
    .update({ data: { ...existing.data, ...data } })
    .eq("id", record_id)
    .select()
    .single();
  if (error) {
    throw error;
  }
  return jsonResponse(record);
}

/** DELETE: removes one of the caller's tenant's rows. */
export async function deleteRecord(call: RecordCall): Promise<Response> {
  const { record_id } = call.body;
  if (!record_id) {
    return jsonResponse({ error: "record_id required" }, 400);
  }
  const { data: record } = await call.db
    .from("crm_records")
    .select("tenant_id")
    .eq("id", record_id)
    .single();
  if (!record || record.tenant_id !== call.tenantId) {
    return jsonResponse({ error: "Access denied" }, 403);
  }
  const { error } = await call.db
    .from("crm_records")
    .delete()
    .eq("id", record_id);
  if (error) {
    throw error;
  }
  return jsonResponse({ success: true });
}
