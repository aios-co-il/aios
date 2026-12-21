/**
 * Makes a saved character's role skins from its picture, a few at a time, and
 * stores each batch as it lands so the app shows the progress. Stops when the
 * character's picture changed meanwhile (a newer run owns the skins then).
 */

import type { DbClient } from "../_shared/supabase-clients.ts";
import { PERSONA_IMAGE_BUCKET, skinPicturePath } from "./paths.ts";
import {
  PERSONA_SKIN_SLUGS,
  skinPrompt,
} from "../_shared/carmen/persona-skins.ts";

/** One picture from the image model, optionally restyling a reference picture. */
export type MakeImage = (
  prompt: string,
  reference?: Uint8Array,
) => Promise<Uint8Array>;

/** Skins made at once; the model is slow, so a few in parallel keep a run short. */
const BATCH = 3;

export interface SkinRun {
  db: DbClient;
  makeImage: MakeImage;
  tenantId: string;
  personaId: string;
  imagePath: string;
}

/** Makes every skin; returns how many were stored. Failures are logged, not thrown. */
export async function makePersonaSkins(run: SkinRun): Promise<number> {
  const { db, tenantId, personaId, imagePath } = run;
  const { data: picture, error } = await db.storage
    .from(PERSONA_IMAGE_BUCKET)
    .download(imagePath);
  if (error || !picture) {
    console.error("[carmen-persona-image] picture download failed", error);
    return 0;
  }
  const reference = new Uint8Array(await picture.arrayBuffer());
  const made: Record<string, string> = {};
  if (!(await storeSkins(run, made))) {
    return 0;
  }
  for (let start = 0; start < PERSONA_SKIN_SLUGS.length; start += BATCH) {
    const batch = PERSONA_SKIN_SLUGS.slice(start, start + BATCH);
    const results = await Promise.allSettled(
      batch.map((slug) => makeSkin(run, slug, reference)),
    );
    results.forEach((result, index) => {
      if (result.status === "fulfilled") {
        made[batch[index]] = result.value;
      } else {
        console.error(
          `[carmen-persona-image] skin ${batch[index]} failed`,
          result.reason,
        );
      }
    });
    if (!(await storeSkins(run, made))) {
      return Object.keys(made).length;
    }
  }
  console.log(
    `[carmen-persona-image] ${personaId}: ${Object.keys(made).length} of ${PERSONA_SKIN_SLUGS.length} skins`,
  );
  return Object.keys(made).length;
}

async function makeSkin(run: SkinRun, slug: string, reference: Uint8Array) {
  const bytes = await run.makeImage(skinPrompt(slug), reference);
  const path = skinPicturePath(run.tenantId, run.personaId, slug);
  const { error } = await run.db.storage
    .from(PERSONA_IMAGE_BUCKET)
    .upload(path, bytes, { contentType: "image/png", upsert: false });
  if (error) {
    throw new Error(`upload failed: ${error.message}`);
  }
  return path;
}

/** Writes the skins so far; false when the character or its picture is gone or changed. */
async function storeSkins(run: SkinRun, made: Record<string, string>) {
  const { data, error } = await run.db
    .from("carmen_personas")
    .update({ skin_paths: made })
    .eq("id", run.personaId)
    .eq("tenant_id", run.tenantId)
    .eq("image_path", run.imagePath)
    .select("id");
  if (error) {
    console.error("[carmen-persona-image] storing skins failed", error);
    return false;
  }
  if (!data?.length) {
    console.warn("[carmen-persona-image] picture changed; this run stops");
    return false;
  }
  return true;
}
