/**
 * One report of a webhook call: read its fields, resolve its tenant and
 * client, update or insert it, and copy a new report into the client's SEO
 * table.
 */
// deno-lint-ignore-file no-explicit-any
import { syncSeoRecords } from "../crm/sync-records.ts";
import { ensureSeoTable } from "../crm/table.ts";
import type { Db } from "../db.ts";
import { missingDomain, readReport, type ReportResult } from "./fields.ts";
import { previousClientId, resolveTenantId } from "./owner.ts";
import {
  findExisting,
  insertReport,
  type OwnedReport,
  updateExisting,
} from "./save.ts";

/** The report with its tenant and client filled in, or null without a domain. */
async function ownReport(
  supabase: Db,
  report: any,
): Promise<OwnedReport | null> {
  const fields = readReport(report);
  const domain = fields.domain;
  if (!domain) {
    return null;
  }
  const tenant_id =
    fields.tenant_id || (await resolveTenantId(supabase, domain));
  const resolved_client_id =
    fields.client_id || (await previousClientId(supabase, domain));
  return { ...fields, domain, tenant_id, resolved_client_id };
}

/** Saves one report and answers its result. */
export async function processReport(
  supabase: Db,
  report: any,
): Promise<ReportResult> {
  const r = await ownReport(supabase, report);
  if (!r) {
    return missingDomain(report);
  }
  if (r.report_date) {
    const existing = await findExisting(supabase, r);
    if (existing) {
      return await updateExisting(supabase, r, existing);
    }
  }
  const result = await insertReport(supabase, r);
  if (result.success && r.resolved_client_id && r.tenant_id) {
    const owner = {
      tenantId: r.tenant_id,
      clientId: r.resolved_client_id,
      domain: r.domain,
    };
    await ensureSeoTable(
      supabase,
      owner.tenantId,
      owner.clientId,
      owner.domain,
    );
    await syncSeoRecords(supabase, owner, r.report_data, r.report_date);
  }
  return result;
}
