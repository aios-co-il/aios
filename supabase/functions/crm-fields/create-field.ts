import { type FieldCall, readBody } from "./call.ts";
import { jsonResponse } from "./http.ts";

/** The field types a table column may have. */
const VALID_FIELD_TYPES = [
  "text",
  "long_text",
  "number",
  "date",
  "datetime",
  "checkbox",
  "single_select",
  "multi_select",
  "reference",
  "email",
  "phone",
  "url",
];

/** Postgres unique_violation: the table already has a field with this key. */
const DUPLICATE_KEY = "23505";

/** POST: a new field on a table the caller can see; table_id may come from the query. */
export async function createField({
  req,
  url,
  db,
}: FieldCall): Promise<Response> {
  const body = await readBody(req);
  if (body instanceof Response) {
    return body;
  }
  const table_id = (body && body.table_id) ?? url.searchParams.get("table_id");
  const { name, key, type } = body ?? {};
  if (!table_id || !name || !key || !type) {
    return jsonResponse(
      { error: "table_id, name, key, and type are required" },
      400,
    );
  }
  if (!VALID_FIELD_TYPES.includes(type)) {
    return jsonResponse(
      {
        error: `Invalid field type. Must be one of: ${VALID_FIELD_TYPES.join(", ")}`,
      },
      400,
    );
  }

  // tenant-scope: the caller's own client; RLS limits it to tables they can see.
  const { data: table, error: tableError } = await db
    .from("crm_tables")
    .select("id")
    .eq("id", table_id)
    .single();
  if (tableError || !table) {
    return jsonResponse({ error: "Table not found or access denied" }, 404);
  }

  const { data: field, error } = await db
    .from("crm_fields")
    .insert({
      table_id,
      name,
      key,
      type,
      position: body?.position ?? 0,
      is_required: body?.is_required ?? false,
      is_visible: body?.is_visible ?? true,
      config: body?.config ?? {},
    })
    .select()
    .single();
  if (error?.code === DUPLICATE_KEY) {
    return jsonResponse(
      { error: "Field key already exists for this table" },
      409,
    );
  }
  if (error) {
    throw error;
  }
  return jsonResponse({ field });
}
