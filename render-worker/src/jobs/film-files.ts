import { join } from "node:path";
import type { FilmBrand } from "../compose/types.ts";
import type { SourceScene } from "../compose/types.ts";
import type { SupabaseRest } from "../supabaseRest.ts";
import type { loadFilmSources } from "./film-sources.ts";
import { materialize } from "./media-file.ts";
import type { VideoRun } from "./types.ts";

/** What a render step needs: the database, the run, its scratch folder and its log. */
export interface RenderStep {
  db: Pick<SupabaseRest, "download">;
  run: VideoRun;
  dir: string;
  log: (line: string) => void;
}

/** Download every scene's clip, still, voice and move clip, the music bed and the narration. */
export async function localizeSources(
  { db, run, dir, log }: RenderStep,
  sources: Awaited<ReturnType<typeof loadFilmSources>>,
) {
  const local: Array<SourceScene> = [];
  for (const [index, scene] of sources.scenes.entries()) {
    local.push({
      ...scene,
      clipPath: await materialize(
        db,
        run.tenant_id,
        scene.clipPath,
        join(dir, `clip-${index}`),
      ),
      stillPath: scene.stillPath
        ? await materialize(
            db,
            run.tenant_id,
            scene.stillPath,
            join(dir, `still-${index}`),
          )
        : null,
      voicePath: scene.voicePath
        ? await materialize(
            db,
            run.tenant_id,
            scene.voicePath,
            join(dir, `voice-${index}`),
          )
        : null,
      // The move is extra: a file that cannot be read leaves the scene as its talking clip.
      moveClipPath: scene.moveClipPath
        ? await materialize(
            db,
            run.tenant_id,
            scene.moveClipPath,
            join(dir, `move-${index}`),
          ).catch((error) => {
            log(`[render] ${run.id} move clip skipped: ${error.message}`);
            return null;
          })
        : null,
    });
  }
  const musicPath = sources.musicPath
    ? await materialize(
        db,
        run.tenant_id,
        sources.musicPath,
        join(dir, "music"),
      )
    : null;
  const narrationPath = sources.narrationPath
    ? await materialize(
        db,
        run.tenant_id,
        sources.narrationPath,
        join(dir, "narration"),
      )
    : null;
  return { local, musicPath, narrationPath };
}

/** The brand logo as a local picture, or null when it cannot be read or is not a picture. */
export async function loadLogo(
  { db, run, dir, log }: RenderStep,
  brand: FilmBrand | null,
) {
  let logoPath: string | null = null;
  if (brand?.logoUrl) {
    try {
      const file = await materialize(
        db,
        run.tenant_id,
        brand.logoUrl,
        join(dir, "logo"),
      );
      // Anything but a picture would break the end card, so the film closes without it.
      if (!/\.(png|jpg|webp|svg)$/.test(file)) {
        throw new Error("the logo file is not a picture");
      }
      logoPath = file;
    } catch (error) {
      // A logo outside the tenant folder or the media hosts is left off the end card.
      log(
        `[render] ${run.id} logo skipped: ${error instanceof Error ? error.message : error}`,
      );
    }
  }
  return logoPath;
}
