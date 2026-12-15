import {
  brandColorsFromPayload,
  logoUrlFromPayload,
  visualStyleFromPayload,
  type CreativeJobMeta,
} from "../../_shared/creative/payloadMeta.ts";
import { publicFunctionUrl } from "../../_shared/public-api/url.ts";
import { CREATIVE_MARKER } from "../creative-direct/identity.ts";
import { sb } from "../db.ts";
import { patchPayload } from "../variations/payload.ts";

/** One job being dispatched: its ids, one-time token and what the caller sent about the variation. */
export interface DispatchedJob {
  itemId: string;
  tenantId: string;
  jobId: string;
  jobToken: string;
  variationId: string;
  variation: Record<string, unknown>;
  jobMeta: CreativeJobMeta;
}

/** Append the job as running to the payload (keeping the last eight jobs) before the agent is called. */
export async function recordRunningJob({
  itemId,
  tenantId,
  jobId,
  jobToken,
  variationId,
  variation,
  jobMeta,
}: DispatchedJob): Promise<void> {
  const payloadSnapshot = itemId
    ? await sb()
        .from("marketing_work_items")
        .select("payload,title")
        .eq("id", itemId)
        .eq("tenant_id", tenantId)
        .maybeSingle()
    : { data: null };
  const itemPayload = (payloadSnapshot.data?.payload ?? {}) as Record<
    string,
    unknown
  >;
  const itemTitle =
    typeof payloadSnapshot.data?.title === "string"
      ? payloadSnapshot.data.title
      : undefined;

  await patchPayload(itemId, tenantId, (current) => ({
    ...current,
    creative_jobs: [
      ...(Array.isArray(current.creative_jobs)
        ? (current.creative_jobs as Array<Record<string, unknown>>)
        : []
      ).slice(-8),
      {
        id: jobId,
        token: jobToken,
        status: "running",
        variation_id: variationId,
        variation_name: variation.name,
        copy_key: variation.copy_key,
        copy_label: variation.copy_label,
        copy_text: variation.copy_text,
        parent_id: variation.parent_id,
        concept_id: variation.concept_id,
        concept_name: variation.concept_name,
        visual_style:
          jobMeta.visual_style ?? visualStyleFromPayload(itemPayload),
        composition_id: jobMeta.composition_id,
        brand_colors:
          jobMeta.brand_colors ?? brandColorsFromPayload(itemPayload),
        live_text_layers:
          jobMeta.live_text_layers ?? itemPayload.live_text_layers === true,
        title: jobMeta.title ?? itemTitle,
        logo_url: jobMeta.logo_url ?? logoUrlFromPayload(itemPayload),
        composition_seed: jobMeta.composition_seed,
        created_at: new Date().toISOString(),
      },
    ],
    department: "creative",
  }));
}

/** The write-back instructions the agent follows to POST the PNG with action=complete. */
export function buildJobCallback({
  itemId,
  tenantId,
  jobId,
  jobToken,
  variationId,
  variation,
}: DispatchedJob): string {
  return [
    `${CREATIVE_MARKER} job ${jobId}`,
    "You are already in the Creative Direct chat. This is one job.",
    "When the PNG is ready, POST it back. Do not open a PR. Do not edit the repo.",
    `POST ${publicFunctionUrl("cursor-generate-creative")}`,
    "Content-Type: application/json",
    `Body JSON: {"action":"complete","tenant_id":"${tenantId}","item_id":"${itemId}","job_id":"${jobId}","job_token":"${jobToken}","image_base64":"<png-base64>","variation":{"id":"${variationId}","name":${JSON.stringify(String(variation.name || "וריאציה"))},"format":${JSON.stringify(String(variation.format || "1:1"))},"copy_key":${JSON.stringify(variation.copy_key ?? null)},"copy_label":${JSON.stringify(variation.copy_label ?? null)},"copy_text":${JSON.stringify(String(variation.copy_text || "").slice(0, 400))},"parent_id":${JSON.stringify(variation.parent_id ?? null)}}}`,
  ].join("\n");
}
