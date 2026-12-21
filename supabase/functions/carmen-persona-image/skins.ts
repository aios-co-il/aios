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

/** Skins made at once: the model is slow, so a few in parallel keep the run inside the function's time limit. */
const SKINS_AT_ONCE = 4;

export interface SkinRun {
  db: DbClient;
  makeImage: MakeImage;
  tenantId: string;
  personaId: string;
  imagePath: string;
}

/**
 * Makes every skin; returns how many the character has. A remake keeps the
 * skins it has until each new one lands; failures are logged, not thrown.
 */
export async function makePersonaSkins(run: SkinRun): Promise<number> {
  const { db, imagePath } = run;
  const { data: picture, error } = await db.storage
    .from(PERSONA_IMAGE_BUCKET)
    .download(imagePath);
  if (error || !picture) {
    console.error("[carmen-persona-image] picture download failed", error);
    return 0;
  }
  const reference = new Uint8Array(await picture.arrayBuffer());
  // A picture changed during the download spends no image-model calls.
  if ((await mergeSkins(run, {})) === null) {
    return 0;
  }
  let count = 0;
  for (
    let start = 0;
    start < PERSONA_SKIN_SLUGS.length;
    start += SKINS_AT_ONCE
  ) {
    const batch = PERSONA_SKIN_SLUGS.slice(start, start + SKINS_AT_ONCE);
    const results = await Promise.allSettled(
      batch.map((slug) => makeSkin(run, slug, reference)),
    );
    const landed: Record<string, string> = {};
    results.forEach((result, index) => {
      if (result.status === "fulfilled") {
        landed[batch[index]] = result.value;
      } else {
        console.error(
          `[carmen-persona-image] skin ${batch[index]} failed`,
          result.reason,
        );
      }
    });
    const stored = await mergeSkins(run, landed);
    if (stored === null) {
      return count;
    }
    count = stored;
  }
  console.log(
    `[carmen-persona-image] ${run.personaId}: ${count} of ${PERSONA_SKIN_SLUGS.length} skins`,
  );
  return count;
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

/**
 * Adds the skins that landed to what the character holds now, so a parallel
 * run's skins stay; returns the skin count, or null when the character or its
 * picture is gone or changed (a newer picture owns the skins then).
 */
async function mergeSkins(
  run: SkinRun,
  landed: Record<string, string>,
): Promise<number | null> {
  const { data: current, error } = await run.db
    .from("carmen_personas")
    .select("skin_paths")
    .eq("id", run.personaId)
    .eq("tenant_id", run.tenantId)
    .eq("image_path", run.imagePath)
    .maybeSingle();
  if (error) {
    console.error("[carmen-persona-image] reading skins failed", error);
    return null;
  }
  if (!current) {
    console.warn("[carmen-persona-image] picture changed; this run stops");
    return null;
  }
  const merged = { ...asSkinMap(current.skin_paths), ...landed };
  if (Object.keys(landed).length === 0) {
    return Object.keys(merged).length;
  }
  const { data, error: writeError } = await run.db
    .from("carmen_personas")
    .update({ skin_paths: merged })
    .eq("id", run.personaId)
    .eq("tenant_id", run.tenantId)
    .eq("image_path", run.imagePath)
    .select("id");
  if (writeError || !data?.length) {
    console.error("[carmen-persona-image] storing skins failed", writeError);
    return null;
  }
  return Object.keys(merged).length;
}

/** A stored skin map, without anything that is not a slug -> path pair. */
function asSkinMap(value: unknown): Record<string, string> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? Object.fromEntries(
        Object.entries(value).filter(
          (entry): entry is [string, string] => typeof entry[1] === "string",
        ),
      )
    : {};
}
