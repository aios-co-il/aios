import { json } from "../http.ts";
import type { CreativeRequest } from "../request/read.ts";
import { patchPayload } from "../variations/payload.ts";

/** Mark one creative job cancelled in the work item's payload. */
export async function cancelJob({
  body,
  tenantId,
  itemId,
}: CreativeRequest): Promise<Response> {
  const jobId = String(body.job_id ?? "");
  if (!jobId) {
    return json({ error: "job_id required" }, 400);
  }
  await patchPayload(itemId, tenantId, (current) => ({
    ...current,
    creative_jobs: (Array.isArray(current.creative_jobs)
      ? (current.creative_jobs as Array<Record<string, unknown>>)
      : []
    ).map((row) =>
      String(row.id) === jobId ? { ...row, status: "cancelled" } : row,
    ),
  }));
  return json({ ok: true });
}
