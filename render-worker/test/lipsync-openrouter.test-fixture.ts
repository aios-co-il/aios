import { fakeFetch, jsonBodyOf } from "./fakes.ts";
import { fakeDb } from "./lipsync.test-fixture.ts";

// A re-lipped scene and a fake OpenRouter video API for the lip-sync tests.

/** fakeDb whose scene clip is an older lip sync over the animated clip "motion-1". */
export function relippedDb() {
  const db = fakeDb();
  const select = db.select;
  db.select = async (table: string, query: string) => {
    if (table === "marketing_assets" && query.includes("type=eq.video_clip")) {
      if (query.includes("id=eq.clip-1")) {
        return [
          {
            id: "clip-1",
            url: "t1/c1/i1/s1/lipsync-v1.mp4",
            meta: {
              lipsync: true,
              dialogue: "שורה ישנה",
              source_kind: "still",
              motion_clip_asset_id: "motion-1",
            },
          },
        ];
      }
      if (query.includes("id=eq.motion-1")) {
        return [
          {
            id: "motion-1",
            url: "t1/c1/i1/s1/clip-v1.mp4",
            meta: { aspect: "9:16" },
          },
        ];
      }
    }
    return select(table, query);
  };
  return db;
}

/** OpenRouter's video API: a POST starts job "hg-1", which is done and charged `cost`. */
export function fakeOpenRouterFetch(
  cost: number,
  posted: Array<PostedVideo> = [],
) {
  return fakeFetch(async (url, init) => {
    if (init.method === "POST") {
      posted.push(jsonBodyOf(init));
      return Response.json({ id: "hg-1" });
    }
    if (url.endsWith("/content?index=0")) {
      return new Response(new Uint8Array([0, 0, 0, 1]));
    }
    return Response.json({ status: "completed", usage: { cost } });
  });
}

/** The video request a fake OpenRouter receives: the fields the tests read. */
export interface PostedVideo {
  model?: string;
  prompt?: string;
  input_references: Array<{
    image_url?: { url: string };
    audio_url?: { url: string };
  }>;
  provider?: { options: { heygen: { motion_prompt: string } } };
}
