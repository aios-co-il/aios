import { useMemo } from "react";
import { getBrandKit } from "@/components/marketing/departments/creative/brandKit";
import {
  conceptCopyJobsForGeneration,
  copyBlocksForGeneration,
} from "@/components/marketing/departments/creative/copyVariations";
import type { CreativeItem } from "@/components/marketing/departments/creative/types";
import {
  getLinkedCopyText,
  getVariations,
} from "@/components/marketing/departments/creative/utils";
import { hydrateVariationLayers } from "@/components/marketing/departments/creative/designedLayers";
import { getVisualStyleId } from "@/components/marketing/departments/creative/visualStyles";

/** The selected project's variations with their layers, and the copy blocks and jobs to generate from. */
export function useProjectVariations(selected: CreativeItem | null) {
  const variations = useMemo(() => {
    const raw = getVariations(selected?.payload ?? null);
    const kit = getBrandKit(selected?.payload);
    const copyText = getLinkedCopyText(selected);
    const styleId = getVisualStyleId(selected?.payload);
    return raw.map((variation) =>
      hydrateVariationLayers(
        variation,
        variation.copyText || copyText,
        selected?.title ?? undefined,
        variation.visualStyle ?? styleId,
        kit.logoUrl,
        kit.brandBook?.colors,
      ),
    );
  }, [selected]);
  const copyBlocks = useMemo(() => {
    try {
      return copyBlocksForGeneration(
        (selected?.payload ?? null) as Record<string, unknown> | null,
      );
    } catch {
      return [];
    }
  }, [selected]);
  const copyJobs = useMemo(() => {
    try {
      return conceptCopyJobsForGeneration(
        (selected?.payload ?? null) as Record<string, unknown> | null,
      );
    } catch {
      return [];
    }
  }, [selected]);
  const generateFromConcepts = copyJobs.some((job) => job.concept);
  return { variations, copyBlocks, copyJobs, generateFromConcepts };
}
