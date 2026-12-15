import type { RpcArgs } from "./fakes.ts";
import { runOf } from "./fakes.ts";
import type { RunOutput, VideoRun } from "../src/jobs/types.ts";

/** The narration tests' world: a two-scene continuous voice run for tenant t1. */

export const TENANT = "t1";
export const ITEM = "item1";
export const VOICE = "d4eLZ8u5dfBCsjp4YPyz";

export function fakeDb(run: VideoRun) {
  const calls: Array<Array<unknown>> = [];
  return {
    calls,
    async select(table: string) {
      if (table === "marketing_work_items") {
        return [{ id: ITEM, tenant_id: TENANT, client_id: "c1" }];
      }
      if (table === "marketing_video_scenes") {
        return [
          { id: "s1", voiceover_text: "שלום לכולם", meta: {} },
          { id: "s2", voiceover_text: "תודה שבאתם", meta: {} },
        ];
      }
      return [];
    },
    async upload(
      _bucket: string,
      path: string,
      bytes: Uint8Array,
      contentType: string,
    ) {
      calls.push(["upload", path, bytes.length, contentType]);
    },
    async update(
      _table: string,
      _filter: string,
      patch: { output: RunOutput },
    ) {
      calls.push(["update", patch.output.audio_meta?.provider]);
      run.output = patch.output;
    },
    async rpc(name: string, args: RpcArgs) {
      calls.push(["rpc", name, args.p_meta?.provider]);
    },
    async insert() {},
    // Only the music job's sizing reads a stored narration; these runs stop before it.
    async download() {
      return new Uint8Array();
    },
  };
}

/** The continuous narration run of the item in the chosen voice. */
export function voiceRun() {
  return runOf({
    id: "run1",
    tenant_id: TENANT,
    item_id: ITEM,
    scene_id: null,
    input: { continuous: true, voice_id: VOICE },
    output: {},
  });
}

/** A 200 mp3 response with extra headers. */
export function audio(headers: Record<string, string> = {}) {
  return new Response(new Uint8Array([1, 2, 3]), {
    status: 200,
    headers: { "content-type": "audio/mpeg", ...headers },
  });
}
