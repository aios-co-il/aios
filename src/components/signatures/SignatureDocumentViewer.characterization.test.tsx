/**
 * Characterization test for SignatureDocumentViewer: seeded props, a fake PDF
 * document and page renders that settle later or fail, resizes, image loads
 * and pointer events, with the DOM and every callback hashed into one digest.
 */
import { createHash } from "node:crypto";
import { useEffect, useRef, useState } from "react";
import { act, cleanup, render } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { SignatureDocumentViewer } from "./SignatureDocumentViewer";
import { step } from "./document-viewer/viewerSteps.test-fixture";
import {
  rng,
  seededPdfState,
  seededProps,
  world,
  type ViewerProps,
} from "./document-viewer/viewerWorld.test-fixture";

vi.mock("./usePdfDocument", async () => {
  const w = await import("./document-viewer/viewerWorld.test-fixture");
  return {
    usePdfDocument: w.fakeUsePdfDocument,
    renderPdfPageToCanvas: w.fakeRenderPage,
  };
});

const RUNS = Number(process.env.VIEWER_RUNS ?? 800);
const STEPS = 14;
const DIGEST =
  "da1118502d46ccc103e45b84c1f765ce72d6a43618597cf510d9598589532873";

const controls = { reprop: () => undefined, rerender: () => undefined } as {
  reprop: () => void;
  rerender: () => void;
};

function log(line: string): void {
  world.log.push(line);
}
function onHeight(h: number): void {
  log(`height ${h}`);
}
function onPages(n: number): void {
  log(`pages ${n}`);
}

function Harness(props: { r: () => number; first: ViewerProps; mode: number }) {
  const [p, setP] = useState(props.first);
  const [, setTick] = useState(0);
  const objectRef = useRef<HTMLDivElement | null>(null);
  controls.reprop = () => setP(seededProps(props.r));
  controls.rerender = () => setTick((t) => t + 1);
  const { mode } = props;
  useEffect(() => {
    if (mode === 1) {
      log(`object ref ${objectRef.current?.dataset.sigPage ?? "null"}`);
    }
  });
  return (
    <SignatureDocumentViewer
      {...p}
      ref={
        mode === 0
          ? (node) => log(`ref ${node?.dataset.sigPage ?? "null"}`)
          : mode === 1
            ? objectRef
            : undefined
      }
      onHeightChange={mode === 2 ? undefined : onHeight}
      onNumPagesChange={mode === 3 ? (n) => log(`fresh pages ${n}`) : onPages}
      onPointerDown={() => log("pointer down")}
      onPointerUp={mode === 1 ? undefined : () => log("pointer up")}
    >
      <span>overlay</span>
    </SignatureDocumentViewer>
  );
}

class FakeResizeObserver {
  entry: { cb: () => void; on: boolean };
  constructor(cb: () => void) {
    this.entry = { cb, on: false };
    world.observers.push(this.entry);
  }
  observe(): void {
    this.entry.on = true;
    log("observe");
  }
  disconnect(): void {
    this.entry.on = false;
    log("disconnect");
  }
}

beforeAll(() => {
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    () => ({ height: world.height }) as DOMRect,
  );
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(
    function (this: HTMLElement) {
      return this.hasAttribute("data-sig-page-stage")
        ? world.width
        : world.parentWidth;
    },
  );
});
afterAll(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function settle(): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

async function playRun(seed: number): Promise<string> {
  const r = rng(seed);
  world.r = r;
  world.log.length = 0;
  world.held.length = 0;
  world.observers.length = 0;
  world.height = 200;
  world.width = 0;
  world.parentWidth = 0;
  world.pdfState = seededPdfState(r);
  render(<Harness r={r} first={seededProps(r)} mode={Math.floor(r() * 4)} />);
  await settle();
  const trace: Array<unknown> = [document.body.innerHTML, world.log.splice(0)];
  for (let i = 0; i < STEPS; i++) {
    trace.push(step(r, controls));
    await settle();
    trace.push(world.log.splice(0), document.body.innerHTML);
  }
  cleanup();
  // Renders still held never settle, so they cannot reach the next run.
  world.held.length = 0;
  trace.push(world.log.splice(0));
  return createHash("sha256").update(JSON.stringify(trace)).digest("hex");
}

describe("SignatureDocumentViewer (characterization)", () => {
  it("plays the seeded runs to the pinned digest", async () => {
    const all = createHash("sha256");
    for (let i = Number(process.env.VIEWER_FROM ?? 0); i < RUNS; i++) {
      const h = await playRun(i * 7919 + 1);
      if (process.env.CHAR_DUMP) {
        process.stdout.write(`run ${i} ${h}\n`);
      }
      all.update(h);
    }
    expect(all.digest("hex")).toBe(DIGEST);
  }, 600_000);
});
