/* eslint-disable @typescript-eslint/no-explicit-any -- untyped ahrefs_reports rows */
import { supabase } from "@/integrations/supabase/client";
import { buildAhrefsRecords, replaceTableRecords } from "./ahrefsRecords";
import {
  ahrefsReportsForClient,
  loadSeoSyncScope,
  normalizeDomain,
  type SeoSyncScope,
} from "./seoReportScope";
import type { CategoryTable } from "./types";

/**
 * The Ahrefs project, mode and protocol to fetch with: the table's own, else
 * the latest report of this client+domain that has a project id, so the fetch
 * can pull tracked_keywords from Rank Tracker. Without this, the snapshot is
 * rebuilt without "ביטויים במעקב".
 */
async function resolveAhrefsProject(scope: SeoSyncScope, target: string) {
  const { settings, clientId, reportTenantIds } = scope;
  let projectId: string | number | null = settings.ahrefs_project_id ?? null;
  let usedMode: string | null = settings.ahrefs_mode ?? null;
  let usedProtocol: string | null = settings.ahrefs_protocol ?? null;
  if (!projectId) {
    const { data: lastWithProject } = await ahrefsReportsForClient(
      clientId,
      reportTenantIds,
      "metadata, domain",
    )
      .not("metadata->ahrefs_project_id", "is", null)
      .limit(20);
    const rows = (lastWithProject as Array<any>) || [];
    const match =
      rows.find((r: any) => !target || normalizeDomain(r.domain) === target) ||
      rows[0];
    const meta = match?.metadata as any;
    if (meta) {
      projectId = meta.ahrefs_project_id ?? null;
      usedMode = usedMode ?? meta.used_mode ?? null;
      usedProtocol = usedProtocol ?? meta.used_protocol ?? null;
    }
  }
  return { projectId, usedMode, usedProtocol };
}

/**
 * Fetches a fresh Ahrefs snapshot for an SEO report table (stored into
 * ahrefs_reports), rebuilds the table's crm_records from the stored reports
 * and records the sync time.
 */
export async function syncStoredAhrefsReportTable(t: CategoryTable) {
  const scope = await loadSeoSyncScope(t, "domain, received_at");
  const { settings, clientId, reportTenantIds, domain } = scope;
  const target = normalizeDomain(domain);
  const { projectId, usedMode, usedProtocol } = await resolveAhrefsProject(
    scope,
    target,
  );

  const { error: fetchError } = await supabase.functions.invoke(
    "fetch-ahrefs-snapshot",
    {
      body: {
        clientId,
        ...(domain ? { domain } : {}),
        country: settings.country || "il",
        ...(projectId ? { projectId } : {}),
        ...(usedMode ? { mode: usedMode } : {}),
        ...(usedProtocol ? { protocol: usedProtocol } : {}),
      },
    },
  );
  if (fetchError) {
    throw fetchError;
  }

  const { data: reports, error } = await ahrefsReportsForClient(
    clientId,
    reportTenantIds,
  );
  if (error) {
    throw error;
  }
  if (!reports || reports.length === 0) {
    throw new Error("לא נמצאו דוחות Ahrefs שמורים");
  }

  const records = buildAhrefsRecords(t, reports as Array<any>, target, true);
  await replaceTableRecords(t.id, records);

  const syncedAt = new Date().toISOString();
  await supabase.functions.invoke("crm-tables", {
    method: "PATCH",
    body: {
      table_id: t.id,
      integration_settings: { ...settings, last_sync_at: syncedAt },
    },
  });
}
