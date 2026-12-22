import { spawnSync } from "node:child_process";
import { dbCalls, runOf } from "./fakes.ts";
import type { SceneRow, VideoRun } from "../src/jobs/types.ts";
import type {
  MediaInput,
  PollResult,
  VideoProvider,
} from "../src/providers/types.ts";
import type { RpcArgs, RunPatch } from "./fakes.ts";

/** A still, an in-memory database, runs and providers for the clip job tests. */

/** A small PNG made with ffmpeg, so the mock provider has a real still to animate. */
export function stillPng() {
  const result = spawnSync(
    "ffmpeg",
    [
      "-hide_banner",
      "-loglevel",
      "error",
      "-f",
      "lavfi",
      "-i",
      "testsrc2=size=320x240",
      "-frames:v",
      "1",
      "-f",
      "image2pipe",
      "-c:v",
      "png",
      "-",
    ],
    { maxBuffer: 10 * 1024 * 1024 },
  );
  return new Uint8Array(result.stdout);
}

/** In-memory stand-in for supabaseRest: records uploads, attaches and updates. */
export function fakeDb({
  still,
  stillUrl = "t1/c1/i1/still.png",
  scene = {},
}: {
  still: Uint8Array;
  stillUrl?: string;
  scene?: Partial<SceneRow>;
}) {
  const calls = dbCalls();
  return {
    calls,
    download: async (bucket: string, path: string) => {
      calls.downloads.push({ bucket, path });
      return still;
    },
    // The run's item, scene and still, as the guard reads them for the run's tenant.
    select: async (table: string, query: string) => {
      if (!query.includes("tenant_id=eq.t1")) {
        return [];
      }
      if (table === "marketing_work_items") {
        return [{ id: "i1", tenant_id: "t1", client_id: "c1" }];
      }
      if (table === "marketing_video_scenes") {
        const id = /id=eq\.([^&]+)/.exec(query)?.[1];
        return [{ id, still_asset_id: "still-1", ...scene }];
      }
      if (table === "marketing_assets" && query.includes("id=eq.still-1")) {
        return [{ id: "still-1", url: stillUrl }];
      }
      return [];
    },
    upload: async (
      bucket: string,
      path: string,
      bytes: Uint8Array,
      contentType: string,
    ) =>
      calls.uploads.push({
        bucket,
        path,
        size: bytes.length,
        bytes,
        contentType,
      }),
    sign: async (bucket: string, path: string) =>
      `https://p.supabase.co/sign/${path}`,
    rpc: async (name: string, args: RpcArgs) => calls.rpcs.push({ name, args }),
    update: async (table: string, query: string, patch: RunPatch) =>
      calls.updates.push({ table, query, patch }),
  };
}

export function clipRun(sceneId: string, extra: Partial<VideoRun> = {}) {
  return runOf({
    id: `run-${sceneId}`,
    tenant_id: "t1",
    item_id: "i1",
    scene_id: sceneId,
    kind: "clip",
    input: {
      still_url: "t1/c1/i1/still.png",
      client_id: "c1",
      motion_prompt: "Slow push in",
      duration_s: 1,
      aspect: "1:1",
    },
    ...extra,
  });
}

/** A provider that records what it is sent and answers each poll with `answer`. */
export function recordingProvider(
  answer: PollResult,
  extra: Partial<VideoProvider> = {},
) {
  const seen: { submits: Array<MediaInput>; polls: number } = {
    submits: [],
    polls: 0,
  };
  const provider: VideoProvider = {
    name: "openrouter",
    model: "m",
    estimate: () => ({ credits: 0, usd: 0 }),
    submit: async (input) => (seen.submits.push(input), { jobId: "job-1" }),
    poll: async () => (seen.polls++, answer),
    ...extra,
  };
  return { seen, provider };
}

export const done: PollResult = {
  status: "succeeded",
  bytes: new Uint8Array([0, 0, 0, 0]),
};

/** An upload's link to the project's private entity-attachments bucket, as the app stores it. */
export function attachmentLink(path: string) {
  return `https://p.supabase.co/storage/v1/object/public/entity-attachments/${path}`;
}
