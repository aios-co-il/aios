// marketing_runs kind report_shot: a picture of a table or dashboard report as its share link
// shows it, stored in the tenant's folder of the private report-shots bucket. The
// scheduled-report-worker queues it and sends the picture with the report.
import type { JobContext, JobResult } from "../handlers.ts";
import { captureReport } from "./capture.ts";
import { chromePath, launchPage } from "./chrome.ts";
import { shotOrigins, snapshotUrl } from "./url.ts";

export const REPORT_SHOT_BUCKET = "report-shots";

/** Takes the picture, stores it, and records its path on the run. */
export async function runReportShot(
  ctx: JobContext,
  deps = { chromePath, launchPage, captureReport, origins: shotOrigins() },
): Promise<JobResult> {
  const url = snapshotUrl(ctx.run.input?.share_url, deps.origins);
  const page = await deps.launchPage(await deps.chromePath());
  let bytes: Uint8Array;
  try {
    bytes = await deps.captureReport(page.cdp, url);
  } finally {
    await page.close();
  }

  const path = `${ctx.run.tenant_id}/${ctx.run.id}.jpg`;
  await ctx.db.upload(REPORT_SHOT_BUCKET, path, bytes, "image/jpeg");
  return {
    output: { image_bucket: REPORT_SHOT_BUCKET, image_path: path },
    provider: "render-worker",
  };
}
