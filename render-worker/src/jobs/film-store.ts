import { readFile } from "node:fs/promises";
import { assertTenantPath } from "../guard.ts";
import type { SupabaseRest } from "../supabaseRest.ts";
import { BUCKET } from "./media-file.ts";
import { rowsOf } from "./rows.ts";
import type { RunItem, VideoRun } from "./types.ts";

/** Upload the film to the run's own path and record it once as the run's render asset. */
export async function storeFilm({
  db,
  run,
  item,
  output,
  durationS,
  timeline,
}: {
  db: Pick<SupabaseRest, "select" | "upload" | "insert">;
  run: VideoRun;
  item: Pick<RunItem, "folder">;
  output: string;
  durationS: number;
  timeline: { scenes: Array<unknown>; aspect: string };
}) {
  const bytes = await readFile(output);
  // One file per run: concurrent renders of the same item can never overwrite each other.
  const path = assertTenantPath(
    run.tenant_id,
    `${item.folder}/render/film-${run.id}.mp4`,
  );
  await db.upload(BUCKET, path, bytes, "video/mp4");
  const existing = rowsOf<{ id: string }>(
    await db.select(
      "marketing_assets",
      `run_id=eq.${run.id}&type=eq.render&select=id`,
    ),
  );
  if (!existing.length) {
    await db.insert("marketing_assets", {
      tenant_id: run.tenant_id,
      item_id: run.item_id,
      run_id: run.id,
      stage_id: run.stage_id,
      type: "render",
      url: path,
      meta: {
        bucket: BUCKET,
        path,
        provider: process.env.REMOTION_DISABLE === "1" ? "compose" : "remotion",
        duration_s: durationS,
        scene_count: timeline.scenes.length,
        aspect: timeline.aspect,
      },
    });
  }
  return path;
}
