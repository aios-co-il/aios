/**
 * Characterization test for capturing a meeting frame when a recording card
 * shows: seeded recordings, tenants, visibility, re-renders and storage
 * outcomes, with every observer, Supabase call, cache refresh and log line
 * hashed into one digest.
 */
import { createHash } from "node:crypto";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { FeedRecording } from "./card/types";
import { useMeetingFrame } from "./useMeetingFrame";
import {
  FakeObserver,
  log,
  pick,
  rng,
  world,
} from "./meeting-frame/frameWorld.test-fixture";

vi.mock("@/integrations/supabase/client", async () => ({
  supabase: (await import("./meeting-frame/frameWorld.test-fixture"))
    .fakeSupabase,
}));
vi.mock("./captureVideoFrame", async () => ({
  captureVideoFrame: (await import("./meeting-frame/frameWorld.test-fixture"))
    .fakeCapture,
}));
vi.mock("@/contexts/TenantContext", async () => {
  const w = await import("./meeting-frame/frameWorld.test-fixture");
  return { useTenant: () => ({ currentTenantId: w.world.tenantId }) };
});

const RUNS = Number(process.env.FRAME_RUNS ?? 2000);
const DIGEST =
  "550e96d5a1e55053c21f0ba421c57e67fa86de80d259ede9b80e67c267c76b4d";

beforeAll(() => {
  vi.stubGlobal("IntersectionObserver", FakeObserver);
  vi.spyOn(console, "error").mockImplementation((...a: Array<unknown>) =>
    log(
      `console.error ${a.map((x) => (x instanceof Error ? `E:${x.message}` : JSON.stringify(x))).join(" ")}`,
    ),
  );
});
afterAll(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function settle(): Promise<void> {
  await act(async () => {
    for (let i = 0; i < 6; i++) {
      await new Promise((done) => setTimeout(done, 0));
    }
  });
}

function seedOutcomes(r: () => number): void {
  const exists = Object.assign(new Error("dup"), { statusCode: "409" });
  const signed = { data: { signedUrl: "https://v/sig" }, error: null };
  world.outcomes = Array.from({ length: 3 }, () => [
    pick(r, [signed, signed, signed, signed, { data: null, error: null }]),
    pick(r, [
      { error: null },
      { error: null },
      { error: { message: "The resource already exists" } },
      { error: exists },
      { error: Object.assign(new Error("denied"), { statusCode: "403" }) },
    ]),
    pick(r, [
      { error: null },
      { error: null },
      { error: null },
      { error: { message: "rls" } },
    ]),
  ]).flat();
}

function seededRec(r: () => number, seed: number): FeedRecording {
  const id = `${seed}-${pick(r, ["a", "b"])}`;
  const group = pick(r, [undefined, 1, 2]);
  const rec = {
    id,
    file_path: pick(r, [
      null,
      "t/m.mp4",
      "t/m.mp4",
      "t/m.m4a",
      "t/m.mkv",
      "t/m.WEBM",
    ]),
    thumbnail_path: pick(r, [null, null, null, "t/thumb.jpg"]),
    recording_type: pick(r, [null, "audio_only", "video"]),
  } as unknown as FeedRecording;
  if (group) {
    rec._group = Array.from({ length: group + 1 }, (_, i) => ({
      ...rec,
      id: i === 0 ? id : `${id}-g${i}`,
    }));
  }
  return rec;
}

async function playRun(seed: number): Promise<string> {
  const r = rng(seed);
  world.log.length = 0;
  world.observers.length = 0;
  world.tenantId = pick(r, ["ten1", "ten2", "ten1", null]);
  world.captureFails = r() < 0.15;
  seedOutcomes(r);
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  vi.spyOn(client, "invalidateQueries").mockImplementation(async (f) => {
    log(`invalidate ${JSON.stringify(f)}`);
  });
  function wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  }
  let rec = seededRec(r, seed);
  const { result, rerender, unmount } = renderHook(
    (p: { rec: FeedRecording }) => useMeetingFrame(p.rec),
    {
      wrapper,
      initialProps: { rec },
    },
  );
  for (let step = 0; step < 6; step++) {
    const action = Math.floor(r() * 6);
    log(`step ${action}`);
    if (action === 0 || action === 1) {
      act(() =>
        result.current(
          pick(r, [
            document.createElement("div"),
            document.createElement("div"),
            document.createElement("div"),
            null,
          ]),
        ),
      );
    } else if (action === 2 || action === 3) {
      const live = world.observers.filter((o) => o.active);
      const o = live[live.length - 1];
      if (o) {
        act(() => o.fire(pick(r, [true, true, false])));
      }
    } else if (action === 4) {
      rec =
        r() < 0.5
          ? seededRec(r, seed)
          : { ...rec, thumbnail_path: pick(r, [null, "x.jpg"]) };
      rerender({ rec });
    } else {
      world.tenantId = pick(r, ["ten1", "ten2", null]);
      rerender({ rec: { ...rec } });
    }
    await settle();
  }
  unmount();
  const trace = world.log.splice(0);
  cleanup();
  return createHash("sha256").update(JSON.stringify(trace)).digest("hex");
}

describe("useMeetingFrame (characterization)", () => {
  it("runs the seeded cards to the pinned digest", async () => {
    const all = createHash("sha256");
    for (let i = Number(process.env.FRAME_FROM ?? 0); i < RUNS; i++) {
      const h = await playRun(i * 7919 + 1);
      if (process.env.CHAR_DUMP) {
        process.stdout.write(`run ${i} ${h}\n`);
      }
      all.update(h);
    }
    expect(all.digest("hex")).toBe(DIGEST);
  }, 600_000);
});
