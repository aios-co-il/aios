import { decodeImageBytes } from "../variations/image.ts";
import { sb } from "../db.ts";
import { json } from "../http.ts";
import type { CreativeRequest } from "../request/read.ts";
import { saveCompletedVariation } from "./complete-variation.ts";

/** The Creative Direct chat posts a finished PNG back; authorised by the job's one-time token. */
export async function completeJob({
  body,
  tenantId,
  itemId,
}: CreativeRequest): Promise<Response> {
  const jobId = String(body.job_id ?? "");
  const token = String(body.job_token ?? "");
  const imageBase64 = String(body.image_base64 ?? "");
  if (!jobId || !token || !imageBase64) {
    return json(
      { error: "job_id, job_token, and image_base64 are required" },
      400,
    );
  }

  const verified = await loadVerifiedJob(itemId, tenantId, jobId, token);
  if (verified instanceof Response) {
    return verified;
  }
  const { payload, job } = verified;

  const bytes = decodeImageBytes(imageBase64);
  const path = `${tenantId}/creative/${itemId}/cursor/${jobId}.png`;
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
  const variationMeta = (
    body.variation && typeof body.variation === "object" ? body.variation : {}
  ) as Record<string, unknown>;
  const variationId = String(
    job.variation_id || variationMeta.id || crypto.randomUUID(),
  );
  await saveCompletedVariation({
    itemId,
    tenantId,
    jobId,
    job,
    payload,
    variationMeta,
    variationId,
    imageUrl,
  });

  await sb()
    .from("marketing_assets")
    .insert({
      tenant_id: tenantId,
      item_id: itemId,
      type: "image",
      url: imageUrl,
      meta: {
        source: "cursor_creative_agent",
        variation_id: variationId,
        job_id: jobId,
      },
    });
}

/** Load the work item and check the job token; the error response when either fails. */
async function loadVerifiedJob(
  itemId: string,
  tenantId: string,
  jobId: string,
  token: string,
): Promise<
  { payload: Record<string, unknown>; job: Record<string, unknown> } | Response
> {
  const { data: item, error } = await sb()
    .from("marketing_work_items")
    .select("payload")
    .eq("id", itemId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error || !item) {
    return json({ error: "item not found" }, 404);
  }
  const payload = {
    ...((item.payload as Record<string, unknown> | null) ?? {}),
  };
  const jobs = Array.isArray(payload.creative_jobs)
    ? ([...payload.creative_jobs] as Array<Record<string, unknown>>)
    : [];
  const job = jobs.find((row) => String(row.id) === jobId);
  if (!job || String(job.token) !== token) {
    return json({ error: "invalid job token" }, 401);
  }
  return { payload, job };
}
