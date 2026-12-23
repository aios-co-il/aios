/**
 * Characterization test for TranscriptViewerDialog: seeded recordings,
 * grouped ids, tenants and summary states, and clicks on copy, download and
 * summarize, with the DOM, the hook's options, the clipboard and the
 * downloaded file hashed into one digest.
 */
import { createHash } from "node:crypto";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { TranscriptViewerDialog } from "./TranscriptViewerDialog";
import {
  pick,
  rng,
  seededRecording,
  world,
} from "./transcript-viewer/transcriptWorld.test-fixture";

vi.mock("@/hooks/useRegenerateRecordingSummary", async () => ({
  useRegenerateRecordingSummary: (
    await import("./transcript-viewer/transcriptWorld.test-fixture")
  ).fakeUseRegenerate,
}));
// Has its own test; it reads the engines' transcripts from the database.
vi.mock("./transcript-viewer/engines/TranscriptEngines", () => ({
  TranscriptEngines: () => null,
}));
vi.mock("@/lib/copyToClipboard", async () => {
  const w = await import("./transcript-viewer/transcriptWorld.test-fixture");
  return {
    copyToClipboard: async (text: string, message: string) => {
      w.world.log.push(`copy ${JSON.stringify(text)} ${message}`);
    },
  };
});

const RUNS = Number(process.env.TRANSCRIPT_RUNS ?? 1500);
const DIGEST =
  "b6772552a552ed1e22c153adb2f29250a30ee88978baab635b65b298c71f8475";

beforeAll(() => {
  vi.stubGlobal("URL", {
    ...URL,
    createObjectURL: (blob: Blob) => {
      world.log.push(`blob ${blob.size} ${blob.type}`);
      return "blob:x";
    },
    revokeObjectURL: (url: string) => world.log.push(`revoke ${url}`),
  });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    world.log.push(`download ${this.download} ${this.href}`);
  });
});
afterAll(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** The DOM without Radix's generated ids. */
function html(): string {
  return document.body.innerHTML.replace(/radix-:r\w+:/g, "radix");
}

function props(r: () => number) {
  return {
    open: r() < 0.85,
    recording: seededRecording(r),
    tenantId: pick(r, [undefined, "", "t1"]),
    recordingIds: pick(r, [undefined, [], ["a", "b"]]),
    onSummarized: pick(r, [
      undefined,
      (md: string) => world.log.push(`summarized ${md}`),
    ]),
  };
}

async function playRun(seed: number): Promise<string> {
  const r = rng(seed);
  world.log.length = 0;
  world.pending = r() < 0.25;
  function onOpenChange(o: boolean): void {
    world.log.push(`openChange ${String(o)}`);
  }
  const { rerender } = render(
    <TranscriptViewerDialog {...props(r)} onOpenChange={onOpenChange} />,
  );
  const trace: Array<unknown> = [html(), world.log.splice(0)];
  for (const button of Array.from(document.body.querySelectorAll("button"))) {
    await act(async () => {
      fireEvent.click(button);
    });
    trace.push(world.log.splice(0));
  }
  world.pending = r() < 0.25;
  rerender(
    <TranscriptViewerDialog {...props(r)} onOpenChange={onOpenChange} />,
  );
  trace.push(html(), world.log.splice(0));
  cleanup();
  return createHash("sha256").update(JSON.stringify(trace)).digest("hex");
}

describe("TranscriptViewerDialog (characterization)", () => {
  it("plays the seeded runs to the pinned digest", async () => {
    const all = createHash("sha256");
    for (let i = Number(process.env.TRANSCRIPT_FROM ?? 0); i < RUNS; i++) {
      const h = await playRun(i * 7919 + 1);
      if (process.env.CHAR_DUMP) {
        process.stdout.write(`run ${i} ${h}\n`);
      }
      all.update(h);
    }
    expect(all.digest("hex")).toBe(DIGEST);
  }, 600_000);
});
