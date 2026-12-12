import type { SnapshotContext } from "../context.ts";
import { normalizeDomain } from "../domain.ts";
import { isJsonObject, jsonResponse } from "../json.ts";
import { resolveAhrefsProjectId } from "../project/resolve-project.ts";
import { fetchTrackedKeywords } from "./fetch-tracked.ts";
import { fillTrackedFromHistory } from "./history.ts";

/**
 * tracked_only mode: skips all paid Site Explorer calls and only refreshes
 * tracked_keywords, merged into the latest report for the client and domain
 * (organic_keywords, snapshot and comparisons stay as they are).
 */
export async function refreshTrackedOnly(
  ctx: SnapshotContext,
): Promise<Response> {
  const { supabase, client, domain } = ctx;
  const resolved = await resolveAhrefsProjectId(
    supabase,
    ctx.apiKey,
    client,
    domain,
    ctx.request.projectId,
  );
  if (!resolved) {
    return jsonResponse(
      { error: "לא נמצא פרויקט Ahrefs Rank Tracker מתאים לדומיין", domain },
      404,
    );
  }
  const projectId = resolved.projectId;
  const projectMetadata = {
    ahrefs_project_id: String(projectId),
  };

  const { tracked: fetchedTracked, source } = await fetchTrackedKeywords(
    ctx.apiKey,
    projectId,
  );
  const tracked = await fillTrackedFromHistory(
    supabase,
    client,
    domain,
    fetchedTracked,
  );
  const modeMetadata = {
    ...(resolved.mode ? { used_mode: resolved.mode } : {}),
    ...(resolved.protocol ? { used_protocol: resolved.protocol } : {}),
  };

  // Find latest existing report to merge into
  const { data: latestReports } = await supabase
    .from("ahrefs_reports")
    .select("id, report_data, metadata, domain, report_date")
    .eq("tenant_id", client.tenant_id)
    .eq("client_id", client.id)
    .order("report_date", { ascending: false })
    .limit(20);
  const latest =
    (latestReports || []).find((r) => normalizeDomain(r.domain) === domain) ||
    (latestReports || [])[0];

  if (latest) {
    const { error: updErr } = await supabase
      .from("ahrefs_reports")
      .update({
        report_data: {
          ...(isJsonObject(latest.report_data) ? latest.report_data : {}),
          tracked_keywords: tracked,
        },
        metadata: {
          ...(isJsonObject(latest.metadata) ? latest.metadata : {}),
          ...projectMetadata,
          tracked_source: source,
          tracked_only_synced_at: new Date().toISOString(),
          ...modeMetadata,
        },
      })
      .eq("id", latest.id);
    if (updErr) {
      console.error("tracked_only update failed:", updErr);
      return jsonResponse(
        { error: "Failed to update report", details: updErr.message },
        500,
      );
    }
  } else {
    // No existing report — create minimal one so the UI still shows tracked keywords
    await supabase.from("ahrefs_reports").insert({
      tenant_id: client.tenant_id,
      client_id: client.id,
      agency_id: client.agency_id,
      domain,
      report_type: "site_explorer",
      report_date: new Date().toISOString().split("T")[0],
      report_data: {
        domain,
        snapshot: {},
        organic_keywords: [],
        tracked_keywords: tracked,
      },
      metadata: {
        source: "fetch-ahrefs-snapshot:tracked_only",
        triggered_by: ctx.caller.id,
        ...projectMetadata,
        tracked_source: source,
        ...modeMetadata,
      },
    });
  }

  return jsonResponse({
    success: true,
    mode: "tracked_only",
    domain,
    projectId: String(projectId),
    tracked_count: tracked.length,
    tracked_source: source,
    merged_into_report_id: latest?.id ?? null,
  });
}
