import { buildLayersForComplete } from "../../_shared/creative/completeVariation.ts";
import type { CompositionId } from "../../_shared/creative/compositions-catalog.ts";
import {
  brandColorsFromPayload,
  logoUrlFromPayload,
  usedCompositionIdsFromPayload,
  visualStyleFromPayload,
} from "../../_shared/creative/payloadMeta.ts";
import type {
  CreativeFormat,
  CreativeVisualStyleId,
} from "../../_shared/creative/types.ts";
import { sb } from "../db.ts";
import { decodeImageBytes, resolveVariationRow } from "./image.ts";
import { patchPayload } from "./payload.ts";

/** Upload a replacement image for a variation, rebuild its layers and record the asset. */
export async function applyVariationImage({
  itemId,
  tenantId,
  variationId,
  imageBase64,
  storageKey,
  assetMeta,
}: {
  itemId: string;
  tenantId: string;
  variationId: string;
  imageBase64: string;
  storageKey: string;
  assetMeta: Record<string, unknown>;
}): Promise<{ imageUrl: string; variationId: string }> {
  const { data: item, error } = await sb()
    .from("marketing_work_items")
    .select("payload")
    .eq("id", itemId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error || !item) {
    throw new Error("item not found");
  }
  const payload = {
    ...((item.payload as Record<string, unknown> | null) ?? {}),
  };
  const list = Array.isArray(payload.variations)
    ? (payload.variations as Array<Record<string, unknown>>)
    : [];
  const resolved = resolveVariationRow(list, variationId);
  if (!resolved) {
    throw new Error("variation not found");
  }
  const { row: existing, resolvedId } = resolved;

  const bytes = decodeImageBytes(imageBase64);
  const path = `${tenantId}/creative/${itemId}/${storageKey}`;
  const upload = await sb()
    .storage.from("entity-attachments")
    .upload(path, bytes, {
      contentType: "image/png",
      upsert: true,
    });
  if (upload.error) {
    throw upload.error;
  }
  const { data: pub } = sb()
    .storage.from("entity-attachments")
    .getPublicUrl(path);
  const imageUrl = pub.publicUrl;

  const copyText = String(existing.copyText ?? existing.copy_text ?? "");
  const format = (existing.format ?? payload.format ?? "1:1") as CreativeFormat;
  const visualStyle = (existing.visualStyle ??
    visualStyleFromPayload(payload) ??
    "swiss") as CreativeVisualStyleId;
  const compositionId = existing.compositionId as CompositionId | undefined;
  const brandColors = brandColorsFromPayload(payload);
  const liveTextLayers =
    existing.liveTextLayers === true || existing.live_text_layers === true;
  const title = typeof payload.title === "string" ? payload.title : undefined;
  const logoUrl = logoUrlFromPayload(payload);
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
      compositionSeed: `${existing.copyKey || existing.copy_key || ""}|${existing.copyLabel || existing.copy_label || ""}|${copyText.slice(0, 48)}`,
      usedCompositionIds: usedCompositionIdsFromPayload(payload),
    });

  await patchPayload(itemId, tenantId, (current) => {
    const variations = Array.isArray(current.variations)
      ? ([...current.variations] as Array<Record<string, unknown>>)
      : [];
    const index = variations.findIndex((row) => String(row.id) === resolvedId);
    if (index < 0) {
      throw new Error("variation not found");
    }
    variations[index] = {
      ...variations[index],
      imageUrl,
      layers: liveTextLayers ? layers : [],
      compositionId: compositionId ?? resolvedCompositionId,
      source: "ai",
    };
    return {
      ...current,
      variations,
      image_url: imageUrl,
      department: "creative",
    };
  });

  await sb().from("marketing_assets").insert({
    tenant_id: tenantId,
    item_id: itemId,
    type: "image",
    url: imageUrl,
    meta: assetMeta,
  });

  return { imageUrl, variationId: resolvedId };
}
