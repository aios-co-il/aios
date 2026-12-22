import { SOUND_EFFECTS } from "../src/jobs/sound-effects.ts";
import {
  SOUND_EFFECTS_VERSION,
  SOUND_EFFECT_NAMES,
} from "../src/jobs/sound-effects-catalog.ts";
import { defined, runOf } from "./fakes.ts";
import type { RunPatch } from "./fakes.ts";
import type { RunOutput } from "../src/jobs/types.ts";

/** The film's tenant and item, an in-memory effects store and the stored-effect rows the sound effect tests share. */

export const TENANT = "11111111-1111-1111-1111-111111111111";
export const ITEM = "22222222-2222-2222-2222-222222222222";

export function effectsDb({
  assets = [],
  failUpload = false,
}: { assets?: Array<StoredEffect>; failUpload?: boolean } = {}) {
  const calls: {
    uploads: Array<{ bucket: string; path: string; size: number }>;
    updates: Array<{ table: string; filter: string; patch: RunPatch }>;
    inserts: Array<{ table: string; row: StoredEffect & { type: string } }>;
  } = { uploads: [], updates: [], inserts: [] };
  return {
    calls,
    async select(table: string) {
      return table === "marketing_assets" ? assets : [];
    },
    async upload(bucket: string, path: string, bytes: Uint8Array) {
      if (failUpload) {
        throw new Error("storage down");
      }
      calls.uploads.push({ bucket, path, size: bytes.length });
    },
    async update(table: string, filter: string, patch: RunPatch) {
      calls.updates.push({ table, filter, patch });
    },
    async insert(table: string, row: StoredEffect & { type: string }) {
      calls.inserts.push({ table, row });
    },
  };
}

export function run(output: RunOutput | null = {}) {
  return runOf({
    id: "run-1",
    tenant_id: TENANT,
    item_id: ITEM,
    stage_id: "stage-1",
    output,
  });
}
export const item = { folder: `${TENANT}/general/${ITEM}` };
/** A stored effect of the film, as marketing_assets returns it. */
export function asset(effect: string, version = SOUND_EFFECTS_VERSION) {
  return {
    url: `t/${effect}-v${version}.mp3`,
    meta: { effect, version },
  };
}
export const ALL = SOUND_EFFECT_NAMES;
/** The effect of the set asked as `text`. */
export function effectNamed(text: string) {
  return defined(
    ALL.find((name) => SOUND_EFFECTS[name].text === text),
    `effect asked as ${text}`,
  );
}
/** What workshop_produce_video quotes for the set (video-cost.ts SOUND_EFFECTS_USD). */
export const QUOTE = 0.09;

/** A sound effect's marketing_assets row: its file and the meta that names it. */
export interface StoredEffect {
  url: string;
  meta: Record<string, unknown>;
}
