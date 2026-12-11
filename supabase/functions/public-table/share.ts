import type { ShareDb } from "./http.ts";

/** A row passed to the viewer as stored. */
export type StoredRow = Record<string, unknown>;

/** The shared crm_tables row, as `select("*, crm_tables(*)")` returns it. */
export type ShareTable = {
  id: string;
  name: string;
  tenant_id: string;
  client_id?: string | null;
  integration_type?: string | null;
  integration_settings?: Record<string, unknown> | null;
  category?: string | null;
};

/** The active share for a token, with its table; null when there is none. */
export async function findActiveShare(supabase: ShareDb, shareToken: string) {
  const { data: share, error: shareError } = await supabase
    .from("table_shares")
    .select("*, crm_tables(*)")
    .eq("share_token", shareToken)
    .eq("is_active", true)
    .single();
  return shareError || !share ? null : share;
}

/** The name of the agency of the table's client, if any. */
export async function loadAgencyName(
  supabase: ShareDb,
  clientId: string | null | undefined,
): Promise<string | null> {
  if (!clientId) {
    return null;
  }
  const { data: client } = await supabase
    .from("clients")
    .select("agency_id, agencies(name)")
    .eq("id", clientId)
    .single();
  // PostgREST returns the one agency as an object; the inferred type says list.
  const agency = client?.agencies as { name?: string } | null | undefined;
  return agency?.name || null;
}

/** The table's fields in display order. */
export async function loadFields(supabase: ShareDb, tableId: string) {
  const { data: fields } = await supabase
    .from("crm_fields")
    .select("*")
    .eq("table_id", tableId)
    .order("sort_order");
  return fields;
}
