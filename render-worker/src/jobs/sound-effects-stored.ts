/**
 * A film's stored sound effects: the marketing_assets rows of its item (this set's version and
 * version 1's), and the effects by kind for the mix (sound-effects.ts makes the missing ones).
 */
import {
  LEGACY_EFFECTS,
  SOUND_EFFECTS,
  SOUND_EFFECTS_VERSION,
  SOUND_EFFECT_NAMES as NAMES,
  TRANSITION_NAMES,
} from "./sound-effects-catalog.ts";
import { metaOf, rowsOf } from "./rows.ts";
import type { AssetRow, VideoRun } from "./types.ts";
import type { SupabaseRest } from "../supabaseRest.ts";

/** Version 1's transition sound(s): a film made before the set plays its one whoosh. */
const LEGACY_TRANSITIONS = Object.keys(LEGACY_EFFECTS).filter(
  (name) => LEGACY_EFFECTS[name] === "transition",
);

/**
 * The film's effects by kind, from filmSoundEffects' paths: its transition sounds in the set's
 * order ({ name, path }) and its impact's path.
 */
export function effectsByKind(paths: Record<string, unknown> = {}) {
  return {
    transitions: [...TRANSITION_NAMES, ...LEGACY_TRANSITIONS].flatMap(
      (name) => {
        const path = paths[name];
        return typeof path === "string" ? [{ name, path }] : [];
      },
    ),
    impact: typeof paths.impact === "string" ? paths.impact : null,
  };
}

/** The set's effects, with version 1's whoosh or impact standing in for a kind it lacks. */
export function withLegacy(
  paths: Record<string, string>,
  legacy: Record<string, string>,
) {
  const out = { ...paths };
  function has(kind: string) {
    return NAMES.some((name) => out[name] && SOUND_EFFECTS[name].kind === kind);
  }
  for (const [name, kind] of Object.entries(LEGACY_EFFECTS)) {
    if (legacy[name] && !has(kind)) {
      out[name] = legacy[name];
    }
  }
  return out;
}

/**
 * The item's stored effects of this set by name (the newest row of each) and version 1's
 * (the first row of each).
 */
export async function storedSoundEffects(
  db: Pick<SupabaseRest, "select">,
  run: Pick<VideoRun, "item_id" | "tenant_id">,
) {
  // Rows are read with url=not.is.null, so every path below is a stored file's.
  const paths: Record<string, string> = {};
  const legacy: Record<string, string> = {};
  const rows = rowsOf<Pick<AssetRow, "url" | "meta">>(
    await db.select(
      "marketing_assets",
      `item_id=eq.${encodeURIComponent(String(run.item_id))}&tenant_id=eq.${encodeURIComponent(run.tenant_id)}&type=eq.sound_effect&url=not.is.null&select=url,meta&order=created_at.desc`,
    ),
  );
  for (const row of rows) {
    const meta = metaOf(row);
    const effect = String(meta.effect);
    const url = String(row.url);
    if (meta.version === SOUND_EFFECTS_VERSION && NAMES.includes(effect)) {
      if (!paths[effect]) {
        paths[effect] = url;
      }
    } else if (meta.version === 1 && LEGACY_EFFECTS[effect]) {
      legacy[effect] ??= url;
    }
  }
  return { paths, legacy };
}
