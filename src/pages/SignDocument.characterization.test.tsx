/**
 * Characterization test for the public signing page: seeded links,
 * documents, fields and backend answers, then seeded signer actions, with
 * the DOM, backend calls, toasts, scrolls and focus after each step hashed.
 */
import { createHash } from "node:crypto";
import { act, cleanup, render } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import SignDocument from "./SignDocument";
import { step } from "@/components/SignDocument/signSteps.test-fixture";
import {
  out,
  rng,
  seededWorld,
  state,
} from "@/components/SignDocument/signWorld.test-fixture";

vi.mock("@/integrations/supabase/client", async () => {
  const w = await import("@/components/SignDocument/signWorld.test-fixture");
  return { supabase: { functions: w.fakeFunctions } };
});
vi.mock("@/components/signatures/SignatureDocumentViewer", async () => ({
  SignatureDocumentViewer: (
    await import("@/components/SignDocument/signStubs.test-fixture")
  ).ViewerStub,
}));
vi.mock("@/components/signatures/SignaturePageNavigation", async () => ({
  SignaturePageNavigation: (
    await import("@/components/SignDocument/signStubs.test-fixture")
  ).PageNavStub,
}));
vi.mock("@/components/signatures/SignatureCanvas", async () => ({
  SignatureCanvas: (
    await import("@/components/SignDocument/signStubs.test-fixture")
  ).CanvasStub,
}));
vi.mock("@/components/signatures/SignatureDateField", async () => ({
  SignatureDateField: (
    await import("@/components/SignDocument/signStubs.test-fixture")
  ).DateFieldStub,
}));
vi.mock("@/components/ui/dialog", async () => {
  const s = await import("@/components/SignDocument/signStubs.test-fixture");
  return {
    Dialog: s.DialogStub,
    DialogContent: s.Part,
    DialogHeader: s.Part,
    DialogTitle: s.Part,
    DialogDescription: s.Part,
  };
});
vi.mock("sonner", async () => {
  const w = await import("@/components/SignDocument/signWorld.test-fixture");
  const log = (kind: string) => (m: string) =>
    w.out.log.push(`toast ${kind} ${m}`);
  return {
    toast: { success: log("ok"), error: log("error"), info: log("info") },
  };
});

const RUNS = Number(process.env.SIGN_RUNS ?? 800);
const STEPS = 24;
const DIGEST =
  "547696674c2dde3033c990088b4ed75148179845dfe84155e875515b66549d3c";

function where(el: Element): string {
  return (el as HTMLElement).dataset?.sigFill ?? el.id ?? el.tagName;
}

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  vi.setSystemTime(new Date("2026-12-01T09:00:00Z"));
  Element.prototype.scrollIntoView = function (this: Element, o?: unknown) {
    out.log.push(`scroll ${where(this)} ${JSON.stringify(o)}`);
  };
  vi.spyOn(HTMLElement.prototype, "focus").mockImplementation(function (
    this: HTMLElement,
  ) {
    out.log.push(`focus ${where(this)}`);
  });
});
afterAll(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function settle(): Promise<void> {
  for (let i = 0; i < 30; i++) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });
  }
}

async function playRun(seed: number): Promise<string> {
  const r = rng(seed);
  state.world = seededWorld(r);
  state.submits = 0;
  out.log = [];
  const queryClient = new QueryClient({
    defaultOptions: { queries: { gcTime: 0 }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[`/sign/${state.world.token}`]}>
        <Routes>
          <Route path="/sign/:token" element={<SignDocument />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await settle();
  const trace: Array<unknown> = [document.body.innerHTML, out.log.splice(0)];
  for (let i = 0; i < STEPS; i++) {
    trace.push(step(r));
    await settle();
    trace.push(out.log.splice(0), document.body.innerHTML);
  }
  cleanup();
  queryClient.clear();
  return createHash("sha256").update(JSON.stringify(trace)).digest("hex");
}

describe("SignDocument (characterization)", () => {
  it("plays the seeded runs to the pinned digest", async () => {
    const all = createHash("sha256");
    for (let i = Number(process.env.SIGN_FROM ?? 0); i < RUNS; i++) {
      const h = await playRun(i * 7919 + 1);
      if (process.env.CHAR_DUMP) {
        process.stdout.write(`run ${i} ${h}\n`);
      }
      all.update(h);
    }
    expect(all.digest("hex")).toBe(DIGEST);
  }, 900_000);
});
