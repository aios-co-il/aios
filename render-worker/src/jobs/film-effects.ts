import { join } from "node:path";
import type { EffectFiles } from "../compose/types.ts";
import type { RenderStep } from "./film-files.ts";
import { materialize } from "./media-file.ts";
import { effectsByKind } from "./sound-effects-stored.ts";

/** The film's stored transition and impact effects as local files; one that fails to load is skipped. */
export async function loadEffectFiles(
  { db, run, dir, log }: RenderStep,
  paths: Parameters<typeof effectsByKind>[0],
) {
  const stored = effectsByKind(paths);
  /** Downloads one stored sound effect, or returns null when it cannot be fetched. */
  async function fetchEffect(name: string, path: string) {
    try {
      return await materialize(
        db,
        run.tenant_id,
        path,
        join(dir, `sfx-${name}`),
      );
    } catch (error) {
      log(
        `[render] ${run.id} sound effect ${name} skipped: ${error instanceof Error ? error.message : error}`,
      );
      return null;
    }
  }
  // The film's id draws which transition sound plays at which cut, the same every render.
  const effectFiles: EffectFiles & { transitionPaths: Array<string> } = {
    transitionPaths: [],
    impactPath: null,
    seed: run.item_id,
  };
  for (const { name, path } of stored.transitions) {
    const file = await fetchEffect(name, path);
    if (file) {
      effectFiles.transitionPaths.push(file);
    }
  }
  if (stored.impact) {
    effectFiles.impactPath = await fetchEffect("impact", stored.impact);
  }
  return effectFiles;
}
