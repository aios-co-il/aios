/**
 * Saving one report: an earlier report for the same domain, date and type
 * (and client, else tenant) is updated in place; otherwise a new row is
 * inserted.
 */
import type { Db } from "../db.ts";
import type { ReportFields, ReportResult } from "./fields.ts";

/** A report with its tenant and client resolved. */
export type OwnedReport = ReportFields & {
  domain: string;
  resolved_client_id: string | null;
};

/** The metadata column value: objects as they are, anything else wrapped. */
function metadataOf(metadata: unknown): unknown {
  return typeof metadata === "object" ? metadata : { raw: metadata };
}

/** The stored report this one replaces, when it has a date. */
export async function findExisting(
  supabase: Db,
  r: OwnedReport,
): Promise<{ id: string; client_id: string | null } | null> {
  // The same domain can belong to several CRM clients, so the client is
  // part of the lookup whenever it is known.
  let existingQuery = supabase
    .from("ahrefs_reports")
    .select("id, client_id")
    .eq("domain", r.domain)
    .eq("report_date", r.report_date)
    .eq("report_type", r.report_type);
  if (r.resolved_client_id) {
    existingQuery = existingQuery.eq("client_id", r.resolved_client_id);
  } else if (r.tenant_id) {
    existingQuery = existingQuery.eq("tenant_id", r.tenant_id);
  }
  const { data: existingList } = await existingQuery.limit(1);
  return existingList && existingList.length > 0 ? existingList[0] : null;
}

/** Updates the stored report, keeping a client it already has. */
export async function updateExisting(
  supabase: Db,
  r: OwnedReport,
  existing: { id: string; client_id: string | null },
): Promise<ReportResult> {
  const updatePayload: Record<string, unknown> = {
    report_data: r.report_data,
    metadata: metadataOf(r.metadata),
    received_at: new Date().toISOString(),
    tenant_id: r.tenant_id || null,
  };
  if (!existing.client_id && r.resolved_client_id) {
    updatePayload.client_id = r.resolved_client_id;
  }
  if (r.agency_id) {
    updatePayload.agency_id = r.agency_id;
  }
  const { error: updateError } = await supabase
    .from("ahrefs_reports")
    .update(updatePayload)
    .eq("id", existing.id);
  if (updateError) {
    console.error("Error updating ahrefs report:", updateError);
    return { success: false, error: updateError.message, domain: r.domain };
  }
  return {
    success: true,
    id: existing.id,
    domain: r.domain,
    action: "updated",
  };
}

/** Inserts the report as a new row. */
export async function insertReport(
  supabase: Db,
  r: OwnedReport,
): Promise<ReportResult> {
  const insertPayload: Record<string, unknown> = {
    domain: r.domain,
    report_type: r.report_type,
    report_data: r.report_data,
    metadata: metadataOf(r.metadata),
    report_date: r.report_date || null,
    tenant_id: r.tenant_id || null,
  };
  if (r.resolved_client_id) {
    insertPayload.client_id = r.resolved_client_id;
  }
  if (r.agency_id) {
    insertPayload.agency_id = r.agency_id;
  }
  const { data: inserted, error: insertError } = await supabase
    .from("ahrefs_reports")
    .insert(insertPayload)
    .select("id")
    .single();
  if (insertError) {
    console.error("Error inserting ahrefs report:", insertError);
    return { success: false, error: insertError.message, domain: r.domain };
  }
  return {
    success: true,
    id: inserted.id,
    domain: r.domain,
    action: "inserted",
  };
}
