import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { buildNextGenerateEstimate } from "@/components/marketing/departments/creative/CreativeCostDialog";
import type {
  CreativeItem,
  StoryboardFrame,
} from "@/components/marketing/departments/creative/types";
import {
  defaultFormat,
  getProjectType,
  getVariations,
} from "@/components/marketing/departments/creative/utils";
import { summarizeStoredImageCosts } from "@/components/marketing/departments/creative/imageCost";

import { NO_FRAMES } from "./useStoryboards";
/** Spent and next-generation cost of each project in the list. */
export function useProjectCosts(
  tenantId: string,
  items: Array<CreativeItem>,
  storyboards: Record<string, Array<StoryboardFrame>>,
) {
  const itemIds = items.map((item) => item.id);

  const { data: runCosts = [] } = useQuery({
    queryKey: ["creative-project-runs", tenantId, itemIds.join(",")],
    enabled: itemIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("marketing_runs")
        .select("item_id, tokens_in, tokens_out, cost_usd, model")
        .eq("tenant_id", tenantId)
        .in("item_id", itemIds);
      if (error) {
        throw error;
      }
      return data ?? [];
    },
  });

  const costRows = useMemo(() => {
    const runsByItem = new Map<string, typeof runCosts>();
    for (const run of runCosts) {
      const list = runsByItem.get(run.item_id ?? "") ?? [];
      list.push(run);
      runsByItem.set(run.item_id ?? "", list);
    }
    return items.map((item) => {
      const isVideo = getProjectType(item.payload) === "video";
      const format = defaultFormat(item.payload);
      const frames = storyboards[item.id] ?? NO_FRAMES;
      const images = isVideo
        ? frames.map((frame) => ({
            generationCost: frame.generationCost,
            imageUrl: frame.imageUrl,
            format,
          }))
        : getVariations(item.payload).map((variation) => ({
            generationCost: variation.generationCost,
            imageUrl: variation.imageUrl,
            source: variation.source,
            format: variation.format,
          }));
      const next = buildNextGenerateEstimate(item, frames);
      return {
        item,
        spent: summarizeStoredImageCosts(
          images,
          isVideo ? "medium" : "high",
          runsByItem.get(item.id) ?? [],
        ),
        next: next.cost,
        nextCount: next.count,
      };
    });
  }, [items, runCosts, storyboards]);
  return costRows;
}
