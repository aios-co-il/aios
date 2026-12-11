/* eslint-disable @typescript-eslint/no-explicit-any -- untyped edge function answers */
import { supabase } from "@/integrations/supabase/client";
import { buildAhrefsRecords, replaceTableRecords } from "./ahrefsRecords";
import {
  ahrefsReportsForClient,
  loadSeoSyncScope,
  normalizeDomain,
} from "./seoReportScope";
import type { CategoryTable } from "./types";

/**
 * Pulls only the tracked keywords of an SEO report table from Ahrefs Rank
 * Tracker, keeps the project id on the table and rebuilds its keyword rows.
 * Returns how many tracked keywords came back.
 */
export async function syncTrackedOnlyForTable(
  t: CategoryTable,
): Promise<number> {
  const { settings, clientId, reportTenantIds, domain } =
    await loadSeoSyncScope(t, "domain");

  const { data, error } = await supabase.functions.invoke(
    "fetch-ahrefs-snapshot",
    {
      body: {
        clientId,
        ...(domain ? { domain } : {}),
        tracked_only: true,
        ...(settings.ahrefs_project_id
          ? { projectId: settings.ahrefs_project_id }
          : {}),
      },
    },
  );
  if (error) {
    throw error;
  }
  if ((data as any)?.error) {
    throw new Error((data as any).error);
  }

  // Persist project id on the table so future syncs (full + tracked) reuse it.
  const persistedProjectId = (data as any)?.projectId;
  if (persistedProjectId && !settings.ahrefs_project_id) {
    await supabase.functions.invoke("crm-tables", {
      method: "PATCH",
      body: {
        table_id: t.id,
        integration_settings: {
          ...settings,
          ahrefs_project_id: persistedProjectId,
        },
      },
    });
  }

  // Rebuild crm_records from the (now-merged) report so the table reflects tracked keywords.
  const { data: reports } = await ahrefsReportsForClient(
    clientId,
    reportTenantIds,
  );
  const records = buildAhrefsRecords(
    t,
    (reports as Array<any>) || [],
    normalizeDomain(domain),
    false,
  );
  if (records.length > 0) {
    await replaceTableRecords(t.id, records);
  }
  return (data as any)?.tracked_count ?? 0;
}
