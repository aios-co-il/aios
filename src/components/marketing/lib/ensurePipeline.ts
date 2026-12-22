import {
  buildDefaultStages,
  type MarketingTrack,
} from "./ensure-pipeline/defaultStages";
export type { MarketingTrack } from "./ensure-pipeline/defaultStages";
import type { Tables } from "@/integrations/supabase/types";
import { supabase } from "@/integrations/supabase/client";

import { isApprovalMode } from "@/types/marketingPipeline";

export const TRACK_LABELS: Record<MarketingTrack, string> = {
  campaigns: "קמפיינים",
  seo_geo: "SEO / GEO",
  social_organic: "סושיאל אורגני",
};

/**
 * A client's pipeline of one track. A client can have duplicates, so this takes the oldest one,
 * the same one the workshop's assign RPC (public.workshop_department_stage) picks. A failed
 * lookup throws: reading it as "no pipeline" would make the caller create a duplicate.
 */
async function findOldestPipeline(clientId: string, track: MarketingTrack) {
  const { data, error } = await supabase
    .from("marketing_pipelines")
    .select("*")
    .eq("client_id", clientId)
    .eq("track", track)
    .order("created_at", { ascending: true })
    .order("id", { ascending: true })
    .limit(1);
  if (error) {
    throw error;
  }
  return data?.[0] ?? null;
}

export async function ensurePipelineForClient({
  clientId,
  tenantId,
  track,
}: {
  clientId: string;
  tenantId: string;
  track: MarketingTrack;
}) {
  // First try to find existing pipeline
  const existing = await findOldestPipeline(clientId, track);

  if (existing) {
    // Check if stages exist — if not, seed them (handles legacy pipelines created before stage seeding)
    const { count } = await supabase
      .from("marketing_pipeline_stages")
      .select("id", { count: "exact", head: true })
      .eq("pipeline_id", existing.id);

    if ((count ?? 0) === 0) {
      const { data: templates } = await supabase
        .from("marketing_stage_templates")
        .select("*")
        .eq("tenant_id", tenantId)
        .eq("track", track);

      const tplByStageType: Record<string, StageTemplate> = {};
      (templates ?? []).forEach((t) => {
        tplByStageType[t.stage_type] = t;
      });

      await supabase.from("marketing_pipeline_stages").insert(
        buildDefaultStages(track).map((s) => {
          const tpl = tplByStageType[s.stage_type];
          return {
            pipeline_id: existing.id,
            tenant_id: tenantId,
            ...s,
            name: tpl?.name ?? s.name,
            agent_id: tpl?.default_agent_id ?? null,
            approval_mode: isApprovalMode(tpl?.default_approval_mode)
              ? tpl.default_approval_mode
              : "manual",
            configuration: {
              instructions: tpl?.default_instructions ?? "",
              tools: tpl?.default_tools ?? [],
              target: tpl?.default_target ?? {},
            },
          };
        }),
      );
    }
    return existing;
  }

  // No pipeline yet: create one
  const { data: created, error } = await supabase
    .from("marketing_pipelines")
    .insert({ client_id: clientId, tenant_id: tenantId, track })
    .select("*")
    .single();

  // If insert failed (e.g. duplicate), try fetching again
  if (error) {
    const retry = await findOldestPipeline(clientId, track);
    if (retry) {
      return retry;
    }
    console.error("ensurePipeline error:", error);
    return null;
  }

  // Load tenant-level templates for this track
  const { data: templates } = await supabase
    .from("marketing_stage_templates")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("track", track);

  const tplByStageType: Record<string, StageTemplate> = {};
  (templates ?? []).forEach((t) => {
    tplByStageType[t.stage_type] = t;
  });

  await supabase.from("marketing_pipeline_stages").insert(
    buildDefaultStages(track).map((s) => {
      const tpl = tplByStageType[s.stage_type];
      return {
        pipeline_id: created.id,
        tenant_id: tenantId,
        ...s,
        name: tpl?.name ?? s.name,
        agent_id: tpl?.default_agent_id ?? null,
        approval_mode: isApprovalMode(tpl?.default_approval_mode)
          ? tpl.default_approval_mode
          : "manual",
        configuration: {
          instructions: tpl?.default_instructions ?? "",
          tools: tpl?.default_tools ?? [],
          target: tpl?.default_target ?? {},
        },
      };
    }),
  );

  return created;
}

export type StageTemplate = Tables<"marketing_stage_templates">;
