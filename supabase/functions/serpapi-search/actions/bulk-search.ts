import type { DbClient } from "../../_shared/supabase-clients.ts";
import { checkKeyword } from "../bulk/check-keyword.ts";
import { recordCheck } from "../bulk/record.ts";
import type { SearchCredentials } from "../credentials.ts";
import { languageCodeOf, locationCodeOf } from "../request.ts";
import { json } from "../responses.ts";
import { normalizeDomain } from "../serp/domain.ts";

/** Waits `ms` (provider rate limits). */
function sleep(ms: number): Promise<unknown> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * action "bulk_search": checks the active keywords (or `keywordIds`) of the
 * tenant's project one by one, saves each rank and stamps the project.
 */
export async function bulkSearch(
  supabase: DbClient,
  tenantId: string,
  projectId: string,
  keywordIds: Array<string> | undefined,
  creds: SearchCredentials,
): Promise<Response> {
  const { data: project, error: projectError } = await supabase
    .from("rank_tracking_projects")
    .select("*")
    .eq("id", projectId)
    .eq("tenant_id", tenantId)
    .single();
  if (projectError || !project) {
    return json({ error: "Project not found" }, 404);
  }

  let keywordQuery = supabase
    .from("rank_tracking_keywords")
    .select("*")
    .eq("project_id", projectId)
    .eq("is_active", true);
  if (keywordIds && keywordIds.length > 0) {
    keywordQuery = keywordQuery.in("id", keywordIds);
  }
  const { data: keywords, error: keywordsError } = await keywordQuery;
  if (keywordsError || !keywords || keywords.length === 0) {
    return json({ error: "No keywords to check" }, 400);
  }

  const results: Array<Record<string, unknown>> = [];
  const target = {
    project,
    normalizedDomain: normalizeDomain(project.domain),
    locationCode: locationCodeOf(project.country),
    languageCode: languageCodeOf(project.language),
  };
  for (const kw of keywords) {
    try {
      const check = await checkKeyword(kw, target, creds);
      if (check.error !== undefined) {
        results.push({ keyword_id: kw.id, error: check.error });
        if (check.backoff) {
          await sleep(2000);
        }
        continue;
      }
      results.push(await recordCheck(supabase, kw, check));
      // DataForSEO recommends 1 request per second
      await sleep(1500);
    } catch (err) {
      console.error(`Error processing keyword ${kw.id}:`, err);
      results.push({ keyword_id: kw.id, error: String(err) });
    }
  }

  await supabase
    .from("rank_tracking_projects")
    .update({ last_checked_at: new Date().toISOString() })
    .eq("id", projectId);

  return json({
    success: true,
    project_id: projectId,
    results,
    checked_count: results.filter((r) => !r.error).length,
    error_count: results.filter((r) => r.error).length,
  });
}
