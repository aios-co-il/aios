import { dbCalls, runOf } from "./fakes.ts";
import type { SceneRow } from "../src/jobs/types.ts";
import type { LipsyncProvider, MediaInput } from "../src/providers/types.ts";
import type { RpcArgs, RunPatch } from "./fakes.ts";

// The lip-sync tests' world: a talking scene with its still and voice for tenant t1, and a recording provider.

export const LINE = "שלום, אני כרמן";
export const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
export const MP3 = new Uint8Array([0x49, 0x44, 0x33, 4, 5, 6]);
export const talkingMeta = { lipsync: true, speaker: "Carmen", dialogue: LINE };

/** The run's item, talking scene and its assets, as the guard reads them for the run's tenant. */
export function fakeDb({
  voiceUrl = "t1/c1/i1/s1/voice-r0.audio",
  voiceText = LINE,
  stillUrl = "t1/c1/i1/s1/still-v1.png",
  clipUrl = "t1/c1/i1/s1/clip-v1.mp4",
  scene = {},
}: {
  voiceUrl?: string;
  voiceText?: string;
  stillUrl?: string;
  clipUrl?: string;
  scene?: Partial<SceneRow>;
} = {}) {
  const calls = dbCalls();
  return {
    calls,
    download: async (bucket: string, path: string) => {
      calls.order.push(`download:${path}`);
      calls.buckets.push(`${bucket}:${path}`);
      return path.includes("voice") ? MP3 : PNG;
    },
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
            duration_s: 4,
            meta: talkingMeta,
            ...scene,
          },
        ];
      }
      if (table === "marketing_assets") {
        if (
          query.includes("id=eq.voice-1") &&
          query.includes("type=eq.voiceover")
        ) {
          return [{ id: "voice-1", url: voiceUrl, meta: { text: voiceText } }];
        }
        // The clip job reads the still by id alone; the lip-sync job also checks its type.
        if (
          query.includes("id=eq.still-1") &&
          !/type=eq\.(?!video_still)/.test(query)
        ) {
          return [{ id: "still-1", url: stillUrl, meta: {} }];
        }
        if (
          query.includes("id=eq.clip-1") &&
          query.includes("type=eq.video_clip")
        ) {
          return [{ id: "clip-1", url: clipUrl, meta: { aspect: "9:16" } }];
        }
        return [];
      }
      return [];
    },
    upload: async (bucket: string, path: string, bytes: Uint8Array) =>
      calls.uploads.push({ bucket, path, size: bytes.length }),
    sign: async (bucket: string, path: string) => {
      calls.signs.push(`${bucket}:${path}`);
      return `https://p.supabase.co/sign/${path}`;
    },
    rpc: async (name: string, args: RpcArgs) => calls.rpcs.push({ name, args }),
    update: async (table: string, query: string, patch: RunPatch) => {
      calls.order.push("update");
      calls.updates.push({ table, query, patch });
    },
  };
}

export function fakeProvider(name = "elevenlabs") {
  const seen: { submits: Array<MediaInput>; polls: number } = {
    submits: [],
    polls: 0,
  };
  const provider: LipsyncProvider = {
    name,
    model: "creatify-aurora",
    needs: "image",
    estimate: ({ durationS }) => ({ credits: 0, usd: (durationS ?? 0) * 0.1 }),
    submit: async (input) => {
      seen.submits.push(input);
      return { jobId: "job-1" };
    },
    poll: async () => {
      seen.polls += 1;
      return { status: "succeeded", bytes: new Uint8Array([0, 0, 0, 1]) };
    },
  };
  return { seen, provider };
}

export const RUN = runOf({
  id: "r1",
  tenant_id: "t1",
  item_id: "i1",
  scene_id: "s1",
  kind: "lipsync",
  input: {},
});
