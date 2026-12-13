/**
 * Characterization test for the leads table's recording cell: seeded
 * recordings, tenants and uploads with storage/table outcomes, with the DOM,
 * every Supabase call, toast, window.open, cache refresh and processing
 * start hashed into one digest.
 */
import { createHash } from "node:crypto";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { LeadRecordingCell } from "./LeadRecordingCell";
import {
  log,
  pick,
  rng,
  show,
  world,
} from "./recording-cell/recordingCellWorld.test-fixture";

vi.mock("@/integrations/supabase/client", async () => ({
  supabase: (await import("./recording-cell/recordingCellWorld.test-fixture"))
    .fakeSupabase,
}));
vi.mock("@/hooks/use-toast", async () => {
  const w = await import("./recording-cell/recordingCellWorld.test-fixture");
  return {
    useToast: () => ({ toast: (t: unknown) => w.log(`toast ${w.show(t)}`) }),
  };
});
vi.mock("@/hooks/useStartRecordingProcessing", async () => {
  const w = await import("./recording-cell/recordingCellWorld.test-fixture");
  return {
    useStartRecordingProcessing:
      (onStarted: () => void) => async (ids: Array<string>) => {
        w.log(`process ${w.show(ids)}`);
        onStarted();
      },
  };
});

const RUNS = Number(process.env.RECCELL_RUNS ?? 1500);
const DIGEST =
  "a0410ee4541f2c78a9ba239f388baf645e07dd22ef088d37c8d95b885d90e14e";

async function ticks(n = 6): Promise<void> {
  for (let i = 0; i < n; i++) {
    await new Promise((done) => setTimeout(done, 0));
  }
}

beforeAll(() => {
  Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", false);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-12T10:00:00Z"));
  vi.spyOn(window, "open").mockImplementation((...a: Array<unknown>) => {
    log(`open ${show(a)}`);
    return null;
  });
});
afterAll(() => {
  Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function seedOutcomes(r: () => number): void {
  world.outcomes = Array.from({ length: 8 }, () =>
    pick(r, [
      { error: null },
      { error: null },
      { data: { id: `rec${Math.floor(r() * 9)}` }, error: null },
      { data: { id: "recX" }, error: null },
      { data: { signedUrl: "https://signed/x" }, error: null },
      { data: null, error: null },
      { error: { message: "denied" } },
    ]),
  );
}

async function playRun(seed: number): Promise<string> {
  const r = rng(seed);
  world.log.length = 0;
  seedOutcomes(r);
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  vi.spyOn(client, "invalidateQueries").mockImplementation(async (f) => {
    log(`invalidate ${JSON.stringify(f)}`);
  });
  const recordings = Array.from({ length: Math.floor(r() * 3) }, (_, i) => ({
    id: `r${i}`,
    label: pick(r, ["שיחה", "Call 2"]),
    url: pick(r, [null, "https://zoom/x"]),
    filePath: pick(r, [null, "t/l/a.mp3"]),
    bucket: pick(r, [undefined, "call-recordings"]),
  }));
  const { container } = render(
    <QueryClientProvider client={client}>
      <LeadRecordingCell
        leadId={pick(r, ["lead1", "lead2"])}
        tenantId={pick(r, ["ten1", "ten2", null])}
        agencyId={pick(r, [undefined, null, "ag1", ""])}
        recordings={recordings}
      />
    </QueryClientProvider>,
  );
  const trace: Array<unknown> = [container.innerHTML];
  for (let step = 0; step < 3; step++) {
    const input = container.querySelector("input") as HTMLInputElement;
    const buttons = Array.from(container.querySelectorAll("button"));
    if (r() < 0.55) {
      const files = Array.from(
        { length: Math.floor(r() * 3) },
        (_, i) =>
          new File(["x"], pick(r, [`a${i}.mp3`, "noext", ".wav", "v.MP4"]), {
            type: pick(r, ["audio/mpeg", "video/mp4", ""]),
          }),
      );
      fireEvent.change(input, { target: { files } });
      await ticks(1);
      trace.push(container.innerHTML);
    } else {
      fireEvent.click(pick(r, buttons));
    }
    await ticks();
    trace.push(world.log.splice(0), container.innerHTML);
  }
  cleanup();
  return createHash("sha256").update(JSON.stringify(trace)).digest("hex");
}

describe("LeadRecordingCell (characterization)", () => {
  it("runs the seeded cells to the pinned digest", async () => {
    const all = createHash("sha256");
    for (let i = Number(process.env.RECCELL_FROM ?? 0); i < RUNS; i++) {
      const h = await playRun(i * 7919 + 1);
      if (process.env.CHAR_DUMP) {
        process.stdout.write(`run ${i} ${h}\n`);
      }
      all.update(h);
    }
    expect(all.digest("hex")).toBe(DIGEST);
  }, 600_000);
});
