import { assertEquals } from "jsr:@std/assert@1";
import { executeVideoDirectorTool } from "./video-director-tools.ts";
import { fakeSupabase } from "./testing/fake-supabase.ts";
import { pick, rng } from "./testing/seeded.ts";
import type { DbClient } from "./supabase-clients.ts";

/**
 * Characterization of the video director tools over 400 seeded worlds: tenants,
 * projects, scenes, music, renders, failing tables and the render rpc. Each run
 * records the result, every query and rpc call, and each client access check;
 * the digest pins all of it, so a refactor that changes any of them fails here.
 */

const RUNS = 400;
const DIGEST =
  "76ba972f7d7dc2177d477282d8c307bb7d634739bfe2003c7664c0e4d52d29f9";

const TENANTS = ["tenant-a", "tenant-b"];
const ITEMS = ["item-1", "item-2", "item-3", "item-1", "item-2", ""];
const STATUSES = ["draft", "clip_ready", "clip_approved", undefined];
const ENGINES = [undefined, "veo", "kling"];
const FAILING = [
  null,
  null,
  null,
  null,
  "marketing_work_items",
  "marketing_video_scenes",
  "marketing_assets",
  "marketing_runs",
  "queue_video_render",
];
const RPC_ERRORS = ["no approved clips for item", "permission denied"];
const NAMES = [
  "get_video_storyboard",
  "get_video_storyboard",
  "render_video_film",
  "render_video_film",
  "queue_video_clips",
];
const ASPECTS = [undefined, "9:16", "16:9", "1:1", "4:5", "poster", 7];

type Row = Record<string, unknown>;

function world(rnd: () => number) {
  const items: Array<Row> = [];
  const scenes: Array<Row> = [];
  const assets: Array<Row> = [];
  const runs: Array<Row> = [];

  for (const id of ["item-1", "item-2", "item-3"]) {
    if (rnd() < 0.2) {
      continue;
    }
    const tenant = pick(rnd, TENANTS);
    const video =
      rnd() < 0.3
        ? undefined
        : {
            scene_engine: pick(rnd, ENGINES),
            sound_engine: pick(rnd, ENGINES),
          };
    items.push({
      id,
      tenant_id: tenant,
      title: rnd() < 0.2 ? null : `title ${id}`,
      client_id: rnd() < 0.3 ? null : pick(rnd, ["client-1", "client-2"]),
      current_stage_id: rnd() < 0.2 ? null : `stage-${id}`,
      payload: rnd() < 0.2 ? undefined : { video },
    });
    const count = Math.floor(rnd() * 4);
    for (let n = 0; n < count; n += 1) {
      scenes.push({
        id: `${id}-scene-${n}`,
        item_id: id,
        tenant_id: rnd() < 0.85 ? tenant : "tenant-x",
        position: Math.floor(rnd() * 5),
        title: `scene ${n}`,
        status: pick(rnd, STATUSES),
        duration_s: Math.floor(rnd() * 8),
        overlay_text: null,
        voiceover_text: rnd() < 0.5 ? "line" : null,
        clip_asset_id: rnd() < 0.5 ? `clip-${n}` : null,
        voice_asset_id: null,
      });
    }
    for (let n = 0; n < Math.floor(rnd() * 3); n += 1) {
      assets.push({
        id: `${id}-asset-${n}`,
        item_id: id,
        tenant_id: rnd() < 0.85 ? tenant : "tenant-x",
        type: rnd() < 0.7 ? "music" : "voice",
        url: `https://x/${n}.mp3`,
        created_at: `2026-12-0${1 + Math.floor(rnd() * 9)}`,
      });
    }
    for (let n = 0; n < Math.floor(rnd() * 3); n += 1) {
      runs.push({
        id: `${id}-run-${n}`,
        item_id: id,
        tenant_id: rnd() < 0.85 ? tenant : "tenant-x",
        kind: rnd() < 0.7 ? "render" : "clip",
        status: pick(rnd, ["queued", "done", "failed"]),
        error: null,
        output: null,
        created_at: `2026-12-0${1 + Math.floor(rnd() * 9)}`,
      });
    }
  }

  return {
    marketing_work_items: items,
    marketing_video_scenes: scenes,
    marketing_assets: assets,
    marketing_runs: runs,
  };
}

async function runOnce(seed: number) {
  const rnd = rng(seed);
  const tables = world(rnd);
  const failingTable = pick(rnd, FAILING);
  const rpcMode = pick(rnd, ["queued", "empty", "null"]);
  const failing: Record<string, string> = {};
  if (failingTable) {
    failing[failingTable] =
      failingTable === "queue_video_render"
        ? pick(rnd, RPC_ERRORS)
        : `${failingTable} down`;
  }
  const rpcCalls: Array<Row> = [];
  const db = fakeSupabase(tables, {
    failing,
    rpc: {
      queue_video_render: (args) => {
        rpcCalls.push(args);
        if (rpcMode === "null") {
          return null;
        }
        return rpcMode === "empty" ? [] : [{ id: `run-${seed}` }];
      },
    },
  });
  const checked: Array<string> = [];
  const denied = rnd() < 0.2 ? pick(rnd, ["error", "string"]) : null;
  const args: Row = { item_id: pick(rnd, ITEMS) };
  const aspect = pick(rnd, ASPECTS);
  if (aspect !== undefined) {
    args.aspect = aspect;
  }
  if (rnd() < 0.2) {
    args.stage_id = "someone-elses-stage";
  }

  const own = tables.marketing_work_items.find((i) => i.id === args.item_id);
  const tenant =
    own && rnd() < 0.75 ? String(own.tenant_id) : pick(rnd, TENANTS);
  if (rnd() < 0.3) {
    args.item_id = `  ${args.item_id}  `;
  }

  const result = await executeVideoDirectorTool(
    db as unknown as DbClient,
    tenant,
    pick(rnd, NAMES),
    args,
    async (clientId) => {
      checked.push(clientId);
      if (denied === "error") {
        throw new Error(`no access to ${clientId}`);
      }
      if (denied === "string") {
        throw "denied";
      }
    },
  );

  return { seed, result, queries: db.queries, rpcCalls, checked };
}

async function sha256(text: string) {
  const bytes = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

Deno.test(
  "video director tools keep their results, queries and checks over 400 worlds",
  async () => {
    const runs = [];
    for (let seed = 0; seed < RUNS; seed += 1) {
      runs.push(await runOnce(seed));
    }
    const digest = await sha256(JSON.stringify(runs));
    if (DIGEST === "PENDING") {
      console.log(`video-director digest ${digest}`);
    }
    assertEquals(digest, DIGEST);
  },
);
