import type { DashboardDb } from "../http.ts";
import type { TaggedRecord } from "../table-records.ts";

/** How to find a linked GA or GSC table. */
type LinkedTableQuery = {
  linkedTableId: string | null;
  integrationType: "google_analytics" | "google_search_console";
  clientId: string;
  /** Limits the client lookup to these tenants; GA looks in every tenant. */
  tenants?: Array<string>;
};

/**
 * Appends the linked GA rows to `gaRecords`: the GA rows already read for
 * the dashboard when there are any, saving a second scan; else up to 3,000
 * of the linked (or the client's first) GA table's newest rows.
 */
export async function readGaRecords(
  supabase: DashboardDb,
  clientId: string,
  linkedGaTableId: string | null,
  allRecords: Array<TaggedRecord>,
  gaRecords: Array<Record<string, unknown>>,
) {
  const existingGa = allRecords.filter((r) => r._source === "google_analytics");
  if (existingGa.length > 0) {
    gaRecords.push(...existingGa.map((r) => ({ id: r.id, data: r.data })));
    return;
  }
  const gaTableId = await findLinkedTableId(supabase, {
    linkedTableId: linkedGaTableId,
    integrationType: "google_analytics",
    clientId,
  });
  if (gaTableId) {
    await readTableRecords(supabase, gaTableId, gaRecords);
  }
}

/** The linked table's id when it exists, else the client's first table of the type. */
export async function findLinkedTableId(
  supabase: DashboardDb,
  query: LinkedTableQuery,
): Promise<string | null> {
  if (query.linkedTableId) {
    const { data } = await supabase
      .from("crm_tables")
      .select("id")
      .eq("id", query.linkedTableId)
      .maybeSingle();
    return data?.id || null;
  }
  let lookup = supabase.from("crm_tables").select("id");
  if (query.tenants) {
    lookup = lookup.in("tenant_id", query.tenants);
  }
  const { data } = await lookup
    .eq("integration_type", query.integrationType)
    .eq("client_id", query.clientId)
    .limit(1);
  return data?.[0]?.id || null;
}

/** Appends up to 3,000 of the table's newest rows, a page at a time. */
export async function readTableRecords(
  supabase: DashboardDb,
  tableId: string,
  out: Array<Record<string, unknown>>,
) {
  for (let from = 0; from < 3000; from += 1000) {
    const { data: page, error } = await supabase
      .from("crm_records")
      .select("id, data")
      .eq("table_id", tableId)
      .order("created_at", { ascending: false })
      .range(from, from + 999);
    if (error || !page || page.length === 0) {
      break;
    }
    out.push(...page);
    if (page.length < 1000) {
      break;
    }
  }
}
