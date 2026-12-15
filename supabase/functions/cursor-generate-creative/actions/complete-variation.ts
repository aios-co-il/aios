import { buildLayersForComplete } from "../../_shared/creative/completeVariation.ts";
import {
  brandColorsFromPayload,
  jobMetaFromRecord,
  logoUrlFromPayload,
  usedCompositionIdsFromPayload,
  visualStyleFromPayload,
} from "../../_shared/creative/payloadMeta.ts";
import type { CreativeFormat } from "../../_shared/creative/types.ts";
import { patchPayload } from "../variations/payload.ts";

/** A finished job: its uploaded image and what the job and the callback said about the variation. */
export interface CompletedJob {
  itemId: string;
  tenantId: string;
  jobId: string;
  job: Record<string, unknown>;
  payload: Record<string, unknown>;
  variationMeta: Record<string, unknown>;
  variationId: string;
  imageUrl: string;
}

/** Build the variation's layers and write it, the image and the job's completion into the payload. */
export async function saveCompletedVariation({
  itemId,
  tenantId,
  jobId,
  job,
  payload,
  variationMeta,
  variationId,
  imageUrl,
}: CompletedJob): Promise<void> {
  const jobMeta = jobMetaFromRecord(job);
  const copyText = String(variationMeta.copy_text ?? job.copy_text ?? "");
  const format = (variationMeta.format ??
    payload.format ??
    "1:1") as CreativeFormat;
  const visualStyle =
    jobMeta.visual_style ?? visualStyleFromPayload(payload) ?? "swiss";
  const compositionId = jobMeta.composition_id;
  const brandColors = jobMeta.brand_colors ?? brandColorsFromPayload(payload);
  const liveTextLayers = jobMeta.live_text_layers ?? false;
  const title =
    jobMeta.title ??
    (typeof payload.title === "string" ? payload.title : undefined);
  const logoUrl = jobMeta.logo_url ?? logoUrlFromPayload(payload);
  const { layers, compositionId: resolvedCompositionId } =
    buildLayersForComplete({
      copyText,
      title,
      format,
      visualStyle,
      compositionId,
      brandColors,
      logoUrl,
      liveTextLayers,
      compositionSeed:
        jobMeta.composition_seed ??
        `${job.copy_key || ""}|${job.copy_label || ""}|${copyText.slice(0, 48)}`,
      usedCompositionIds: usedCompositionIdsFromPayload(payload),
    });

  await patchPayload(itemId, tenantId, (current) => {
    const list = Array.isArray(current.variations)
      ? ([...current.variations] as Array<Record<string, unknown>>)
      : [];
    const nextVariation = {
      id: variationId,
      name: String(variationMeta.name || job.variation_name || "וריאציה"),
      imageUrl,
      format: String(format),
      layers,
      comments: [],
      createdAt: new Date().toISOString(),
      source: "ai",
      visualStyle,
      compositionId: compositionId ?? resolvedCompositionId,
      copyKey: variationMeta.copy_key ?? job.copy_key,
      copyLabel: variationMeta.copy_label ?? job.copy_label,
      copyText,
      parentId: variationMeta.parent_id ?? job.parent_id,
      conceptId: variationMeta.concept_id ?? job.concept_id,
      conceptName: variationMeta.concept_name ?? job.concept_name,
      liveTextLayers,
    };
    const index = list.findIndex((row) => String(row.id) === variationId);
    if (index >= 0) {
      list[index] = { ...list[index], ...nextVariation, imageUrl };
    } else {
      list.push(nextVariation);
    }
    const nextJobs = (
      Array.isArray(current.creative_jobs)
        ? (current.creative_jobs as Array<Record<string, unknown>>)
        : []
    ).map((row) =>
      String(row.id) === jobId
        ? { ...row, status: "completed", token: undefined }
        : row,
    );
    return {
      ...current,
      variations: list,
      image_url: imageUrl,
      creative_jobs: nextJobs,
      department: "creative",
    };
  });
}
