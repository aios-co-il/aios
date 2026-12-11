import type { SnapshotContext } from "../context.ts";
import type { JsonObject } from "../json.ts";
import { jsonResponse } from "../json.ts";
import { resolveAhrefsProjectId } from "../project/resolve-project.ts";
import { fetchTrackedKeywords } from "../tracked/fetch-tracked.ts";
import { fillTrackedFromHistory } from "../tracked/history.ts";
import { enrichKeywordMetrics } from "./enrich.ts";
import { fetchComparisons } from "./history-metrics.ts";
import { buildSnapshot, fillKeywordCounts } from "./keyword-counts.ts";
import {
  fetchDomainOrganicKeywords,
  type OrganicKeyword,
  organicFromTracked,
} from "./organic.ts";
import { fetchOverview } from "./overview.ts";

/**
 * A full snapshot: overview metrics, organic keywords, 3- and 12-month
 * comparisons, tracked keywords and keyword metrics, posted to ahrefs-webhook
 * so its table and record syncing runs.
 */
export async function runFullSnapshot(ctx: SnapshotContext): Promise<Response> {
  const { apiKey, domain, request } = ctx;

  // Resolve Rank Tracker project for "ביטויים במעקב" (FREE — no Site Explorer credits).
  let projectId = request.projectId;
  let hintMode = request.mode;
  let hintProtocol = request.protocol;
  const resolvedProject = await resolveAhrefsProjectId(
    ctx.supabase,
    apiKey,
    ctx.client,
    domain,
    projectId,
  );
  if (resolvedProject) {
    projectId = resolvedProject.projectId;
    hintMode = hintMode ?? resolvedProject.mode;
    hintProtocol = hintProtocol ?? resolvedProject.protocol;
  }

  const overview = await fetchOverview(apiKey, domain, hintMode, hintProtocol);
  if (!overview.ok) {
    return overview.response;
  }
  const { target } = overview;

  let organic_keywords: Array<OrganicKeyword> =
    await fetchDomainOrganicKeywords(apiKey, domain, request.country, target);
  const snapshot = buildSnapshot(overview.metrics, organic_keywords);
  const comparison_data = await fetchComparisons(apiKey, domain, target);
  const { tracked: tracked_keywords, source: trackedSource } =
    await trackedKeywords(ctx, projectId);

  // When Site Explorer returns no organic rows but Rank Tracker has phrases, mirror
  // tracked into organic_keywords so the SEO dashboard isn't blank (dentiq.co.il).
  if (organic_keywords.length === 0 && tracked_keywords.length > 0) {
    organic_keywords = organicFromTracked(tracked_keywords);
  }
  fillKeywordCounts(snapshot, organic_keywords);

  const gsc_keyword_metrics = await enrichKeywordMetrics(
    apiKey,
    request.country,
    organic_keywords,
    tracked_keywords,
    request.gscKeywords,
  );

  const webhookJson = await postToWebhook(ctx, {
    tenant_id: ctx.client.tenant_id,
    client_id: ctx.client.id,
    agency_id: ctx.client.agency_id,
    domain,
    report_type: "site_explorer",
    report_date: target.date,
    report_data: {
      domain,
      snapshot,
      organic_keywords,
      tracked_keywords,
      gsc_keyword_metrics,
    },
    comparison_data,
    metadata: {
      source: "fetch-ahrefs-snapshot",
      triggered_by: ctx.caller.id,
      used_mode: target.mode,
      used_protocol: target.protocol,
      ahrefs_project_id: projectId ?? null,
      tracked_source: trackedSource,
    },
  });

  return jsonResponse({
    success: true,
    domain,
    keywords_count: organic_keywords.length,
    tracked_count: tracked_keywords.length,
    tracked_source: trackedSource,
    snapshot,
    webhook: webhookJson,
  });
}

/**
 * The project's tracked keywords, with ranks from earlier reports. A sync
 * that only returns the keyword list never wipes stored ranks.
 */
async function trackedKeywords(
  ctx: SnapshotContext,
  projectId: string | number | undefined,
): Promise<{ tracked: Array<JsonObject>; source: string | null }> {
  let tracked: Array<JsonObject> = [];
  let source: string | null = null;
  if (projectId) {
    try {
      const fetched = await fetchTrackedKeywords(ctx.apiKey, projectId);
      tracked = fetched.tracked;
      source = fetched.source;
      console.log(
        `Ahrefs tracked keywords resolved: project=${projectId} tracked_count=${tracked.length} source=${source ?? "none"}`,
      );
    } catch (e) {
      console.warn(
        "Rank Tracker fetch threw:",
        e instanceof Error ? e.message : String(e),
      );
    }
  }

  const beforeFill = tracked.length;
  tracked = await fillTrackedFromHistory(
    ctx.supabase,
    ctx.client,
    ctx.domain,
    tracked,
  );
  if (beforeFill === 0 && tracked.length > 0) {
    source = "preserved-previous";
    console.log(
      `Preserved ${tracked.length} tracked_keywords from previous report`,
    );
  }
  return { tracked, source };
}

/** Posts the report to ahrefs-webhook and answers its JSON. */
async function postToWebhook(
  ctx: SnapshotContext,
  reportPayload: unknown,
): Promise<unknown> {
  const webhookRes = await fetch(
    `${ctx.supabaseUrl}/functions/v1/ahrefs-webhook`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${ctx.serviceKey}`,
        apikey: ctx.serviceKey,
      },
      body: JSON.stringify(reportPayload),
    },
  );
  return await webhookRes.json();
}
