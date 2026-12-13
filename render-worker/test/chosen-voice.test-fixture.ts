import { dbCalls, runOf } from "./fakes.ts";
import type { RpcArgs, RunPatch } from "./fakes.ts";
import type { RowMeta } from "../src/jobs/types.ts";

/** The chosen-voice tests' world: a talking scene of the user's own picture, for tenant t1. */

export const LINE = "אני כרמן, הקמפיינרית שלך";
export const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
export const MP3 = new Uint8Array([0x49, 0x44, 0x33, 4, 5, 6]);
export const ownPicture = {
  lipsync: true,
  chosen_voice: true,
  speaker: "Carmen, a 3D animated woman with long curly brown hair",
  dialogue: LINE,
};

/** The run's item, a talking scene of the user's own picture and its assets, for tenant t1. */
export function fakeDb(meta: RowMeta = ownPicture) {
  const calls = dbCalls();
  return {
    calls,
    download: async (_bucket: string, path: string) =>
      path.includes("voice") ? MP3 : PNG,
    select: async (table: string, query: string) => {
      if (!query.includes("tenant_id=eq.t1")) {
        return [];
      }
      if (table === "marketing_work_items") {
        return [{ id: "i1", tenant_id: "t1", client_id: "c1" }];
      }
      if (table === "marketing_video_scenes") {
        return [
          {
            id: "s1",
            still_asset_id: "still-1",
            clip_asset_id: "clip-1",
            voice_asset_id: "voice-1",
            voiceover_text: "",
            duration_s: 5,
            meta,
          },
        ];
      }
      if (table === "marketing_assets") {
        if (query.includes("id=eq.voice-1")) {
          return [
            {
              id: "voice-1",
              url: "t1/c1/i1/s1/voice-r0.audio",
              meta: { text: LINE },
            },
          ];
        }
        if (query.includes("id=eq.still-1")) {
          return [{ id: "still-1", url: "t1/c1/i1/s1/still.png", meta: {} }];
        }
        if (query.includes("id=eq.clip-1")) {
          return [{ id: "clip-1", url: "t1/c1/i1/s1/clip-v1.mp4", meta: {} }];
        }
      }
      return [];
    },
    upload: async (
      bucket: string,
      path: string,
      bytes: Uint8Array,
      contentType: string,
    ) => calls.uploads.push({ bucket, path, size: bytes.length, contentType }),
    sign: async (_bucket: string, path: string) =>
      `https://p.supabase.co/sign/${path}`,
    rpc: async (name: string, args: RpcArgs) => calls.rpcs.push({ name, args }),
    update: async (table: string, query: string, patch: RunPatch) =>
      calls.updates.push({ table, query, patch }),
  };
}

export const RUN = runOf({
  id: "run-1",
  tenant_id: "t1",
  item_id: "i1",
  scene_id: "s1",
  kind: "lipsync",
  input: { aspect: "9:16" },
});
