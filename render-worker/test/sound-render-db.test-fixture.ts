import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { AssetRow, WorkItemPayload } from "../src/jobs/types.ts";
import { ITEM, TENANT } from "./sound-render.test-fixture.ts";

/**
 * A database for one render: two scenes with clips in the tenant's folder, and the film's
 * stored sound effects (`sounds`, marketing_assets rows).
 */
export function renderDb(
  dir: string,
  payload: WorkItemPayload,
  sounds: Array<Pick<AssetRow, "url" | "meta">> = [],
) {
  const stored = new Map<string, Uint8Array>();
  const calls: {
    uploads: Array<string>;
    inserts: Array<{ table: string; row: object }>;
  } = { uploads: [], inserts: [] };
  function clipPath(id: string) {
    return `${TENANT}/general/${ITEM}/${id}.mp4`;
  }
  return {
    calls,
    stored,
    async select(table: string, query: string) {
      if (table === "marketing_work_items") {
        return query.includes("select=payload")
          ? [{ payload }]
          : [{ id: ITEM, tenant_id: TENANT, client_id: null }];
      }
      if (table === "marketing_video_scenes") {
        return ["c1", "c2"].map((clip, index) => ({
          id: `s${index + 1}`,
          position: index + 1,
          overlay_text: "",
          voiceover_text: "",
          duration_s: 2,
          clip_asset_id: clip,
          meta: {},
        }));
      }
      if (
        table === "marketing_assets" &&
        query.includes("type=eq.sound_effect")
      ) {
        return sounds;
      }
      if (table === "marketing_assets" && query.startsWith("id=in.")) {
        return ["c1", "c2"].map((id) => ({
          id,
          type: "clip",
          url: clipPath(id),
          meta: { provider: "kling" },
        }));
      }
      return [];
    },
    async download(_bucket: string, path: string) {
      const kept = stored.get(path);
      if (kept) {
        return kept;
      }
      return new Uint8Array(
        await readFile(join(dir, path.split("/").at(-1) ?? "")),
      );
    },
    async upload(_bucket: string, path: string, bytes: Uint8Array) {
      stored.set(path, new Uint8Array(bytes));
      calls.uploads.push(path);
    },
    async update() {},
    async insert(table: string, row: object) {
      calls.inserts.push({ table, row });
    },
  };
}
