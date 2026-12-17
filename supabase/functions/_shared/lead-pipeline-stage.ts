import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

export type LeadPipelineStageRow = {
  stage_key: string;
  label: string;
};

export type FirstActiveLeadStageResult =
  | { ok: true; stageKey: string }
  | { ok: false; reason: "none" }
  | { ok: false; reason: "query_failed"; error: unknown };

/** Loads active pipeline stages for a tenant ordered by sort_order. */
export async function fetchActiveLeadPipelineStages(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<
  | { ok: true; stages: Array<LeadPipelineStageRow> }
  | { ok: false; reason: "query_failed"; error: unknown }
> {
  const { data, error } = await supabase
    .from("lead_pipeline_stages")
    .select("stage_key, label")
    .eq("tenant_id", tenantId)
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (error) {
    console.error("fetchActiveLeadPipelineStages failed:", error);
    return { ok: false, reason: "query_failed", error };
  }

  return { ok: true, stages: data ?? [] };
}

/** Fetches the first active pipeline stage key for a tenant. */
export async function fetchFirstActiveLeadStageKey(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<FirstActiveLeadStageResult> {
  const result = await fetchActiveLeadPipelineStages(supabase, tenantId);
  if (!result.ok) {
    return { ok: false, reason: "query_failed", error: result.error };
  }

  const first = result.stages[0]?.stage_key;
  if (!first) {
    console.warn(
      "fetchFirstActiveLeadStageKey: no active pipeline stage for tenant",
      tenantId,
    );
    return { ok: false, reason: "none" };
  }

  return { ok: true, stageKey: first };
}

/** Returns the first active stage key or null; logs query failures separately from emptiness. */
export async function firstActiveLeadStageKeyOrNull(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<string | null> {
  const result = await fetchFirstActiveLeadStageKey(supabase, tenantId);
  return result.ok ? result.stageKey : null;
}

export type ResolveLeadPipelineStageResult =
  | { ok: true; stageKey: string; usedFallback: boolean }
  | { ok: false; reason: "none" }
  | { ok: false; reason: "query_failed"; error: unknown };

/**
 * Maps free-text to an active stage (key or label, case-insensitive and trimmed),
 * otherwise the tenant's first active stage, logging when a fallback is used.
 */
export async function resolveLeadPipelineStageKey(
  supabase: SupabaseClient,
  tenantId: string,
  rawStatus: string | null | undefined,
): Promise<ResolveLeadPipelineStageResult> {
  const stagesResult = await fetchActiveLeadPipelineStages(supabase, tenantId);
  if (!stagesResult.ok) {
    return {
      ok: false,
      reason: "query_failed",
      error: stagesResult.error,
    };
  }

  const stages = stagesResult.stages;
  if (stages.length === 0) {
    return { ok: false, reason: "none" };
  }

  const trimmed = rawStatus?.trim();
  if (trimmed) {
    const normalized = trimmed.toLowerCase();
    const match = stages.find(
      (stage) =>
        stage.stage_key.toLowerCase() === normalized ||
        stage.label.toLowerCase().trim() === normalized,
    );
    if (match) {
      return { ok: true, stageKey: match.stage_key, usedFallback: false };
    }

    console.warn(
      `resolveLeadPipelineStageKey: unknown status "${trimmed}" for tenant ${tenantId}, using first active stage "${stages[0].stage_key}"`,
    );
  } else {
    console.warn(
      `resolveLeadPipelineStageKey: empty status for tenant ${tenantId}, using first active stage "${stages[0].stage_key}"`,
    );
  }

  return {
    ok: true,
    stageKey: stages[0].stage_key,
    usedFallback: true,
  };
}
