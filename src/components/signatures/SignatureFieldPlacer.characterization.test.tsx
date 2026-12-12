import { createHash } from "node:crypto";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { stubResizeObserver } from "@/test/stubResizeObserver";
import SignatureFieldPlacer, {
  getRecipientColor,
} from "./SignatureFieldPlacer";
import { BOX } from "./field-placer/placerStubs.test-fixture";
import { step } from "./field-placer/placerSteps.test-fixture";
import {
  Harness,
  rng,
  seededWorld,
} from "./field-placer/placerWorld.test-fixture";

vi.mock("@/components/signatures/SignatureDocumentViewer", async () => ({
  SignatureDocumentViewer: (
    await import("./field-placer/placerStubs.test-fixture")
  ).ViewerStub,
}));
vi.mock("@/components/signatures/SignaturePageThumbnails", async () => ({
  SignaturePageThumbnails: (
    await import("./field-placer/placerStubs.test-fixture")
  ).ThumbsStub,
}));
vi.mock("@/components/signatures/SignatureFillFieldSettings", async () => ({
  SignatureFillFieldSettings: (
    await import("./field-placer/placerStubs.test-fixture")
  ).FillSettingsStub,
}));

const RUNS = Number(process.env.PLACER_RUNS ?? 300);
const STEPS = 30;
// Pinned on the pre-split SignatureFieldPlacer.tsx (develop); the split must keep it.
const DIGEST =
  "0c7e927dfc4ff1bb2e956437c2bd35b48afeff1dc283508147f2dfc5b481c3a0";

let ids = 0;

beforeAll(() => {
  stubResizeObserver();
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    () =>
      ({
        ...BOX,
        x: BOX.left,
        y: BOX.top,
        right: BOX.left + BOX.width,
        bottom: BOX.top + BOX.height,
        toJSON: () => BOX,
      }) as DOMRect,
  );
});

afterEach(cleanup);

/** The DOM with React's generated ids masked, so runs do not depend on order. */
function stableHtml(root: HTMLElement): string {
  return root.innerHTML.replace(/:r[0-9a-z]+:/g, ":r:");
}

/** Plays one seeded run and returns its hash. */
function playRun(seed: number): string {
  const r = rng(seed);
  ids = 0;
  vi.spyOn(globalThis.crypto, "randomUUID").mockImplementation(
    () => `new-${ids++}` as `${string}-${string}-${string}-${string}-${string}`,
  );
  const world = seededWorld(r);
  const log: Array<string> = [];
  const { container, unmount } = render(
    <Harness world={world} log={log} Placer={SignatureFieldPlacer} />,
  );
  const trace: Array<unknown> = [stableHtml(container), log.length];
  for (let i = 0; i < STEPS; i++) {
    const name = step(container, r);
    trace.push(name, log.length, log.at(-1) ?? null, stableHtml(container));
  }
  unmount();
  return createHash("sha256").update(JSON.stringify(trace)).digest("hex");
}

describe("SignatureFieldPlacer (characterization)", () => {
  it("keeps the recipient colour cycle", () => {
    expect([0, 1, 5, 6, 13].map(getRecipientColor)).toEqual([
      "#3B82F6",
      "#EF4444",
      "#EC4899",
      "#3B82F6",
      "#EF4444",
    ]);
  });

  it("plays the seeded runs to the pinned digest", () => {
    const all = createHash("sha256");
    for (let i = 0; i < RUNS; i++) {
      const h = playRun(i * 7919 + 1);
      if (process.env.CHAR_DUMP) {
        console.log(`run ${i} ${h}`);
      }
      all.update(h);
    }
    expect(all.digest("hex")).toBe(DIGEST);
  }, 600_000);
});
