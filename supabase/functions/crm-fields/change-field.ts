import { type FieldBody, type FieldCall, readBody } from "./call.ts";
import { jsonResponse } from "./http.ts";

/** PATCH: sets the given settings of one field. */
export async function updateField({ req, db }: FieldCall): Promise<Response> {
  const body = await readBody(req);
  if (body instanceof Response) {
    return body;
  }
  const { field_id } = body;
  if (!field_id) {
    return jsonResponse({ error: "field_id required" }, 400);
  }
  const { data: field, error } = await db
    .from("crm_fields")
    .update(fieldChanges(body))
    .eq("id", field_id)
    .select()
    .single();
  if (error) {
    throw error;
  }
  return jsonResponse({ field });
}

/** DELETE: removes one field. */
export async function deleteField({ req, db }: FieldCall): Promise<Response> {
  const body = await readBody(req);
  if (body instanceof Response) {
    return body;
  }
  const { field_id } = body;
  if (!field_id) {
    return jsonResponse({ error: "field_id required" }, 400);
  }
  const { error } = await db.from("crm_fields").delete().eq("id", field_id);
  if (error) {
    throw error;
  }
  return jsonResponse({ success: true });
}

/** The columns a PATCH writes: each setting it sent (an empty name is skipped). */
function fieldChanges(body: FieldBody) {
  const { name, position, is_required, is_visible, config } = body;
  return {
    updated_at: new Date().toISOString(),
    ...(name ? { name } : {}),
    ...(position !== undefined ? { position } : {}),
    ...(is_required !== undefined ? { is_required } : {}),
    ...(is_visible !== undefined ? { is_visible } : {}),
    ...(config !== undefined ? { config } : {}),
  };
}
