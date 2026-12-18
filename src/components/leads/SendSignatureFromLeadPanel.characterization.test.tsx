import { createHash } from "node:crypto";
import { cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { InvalidateQueryFilters } from "@tanstack/react-query";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import { SendSignatureFromLeadPanel } from "./SendSignatureFromLeadPanel";
import { settle, step } from "./signature-panel/panelSteps.test-fixture";
import {
  out,
  rng,
  seededWorld,
  state,
} from "./signature-panel/panelWorld.test-fixture";

vi.mock("@/integrations/supabase/client", async () => {
  const w = await import("./signature-panel/panelWorld.test-fixture");
  return {
    supabase: {
      from: (t: string) => w.fakeFrom(t),
      storage: { from: (b: string) => w.fakeBucket(b) },
    },
  };
});
vi.mock("@/hooks/useTenantPath", () => ({
  useTenantPath: () => ({ buildPath: (p: string) => `/t/${p}` }),
}));
vi.mock("@/hooks/useCurrentUser", async () => {
  const w = await import("./signature-panel/panelWorld.test-fixture");
  return { useCurrentUser: () => ({ userId: w.state.world.userId }) };
});
vi.mock("@/lib/insertSignatureDocument", async () => {
  const w = await import("./signature-panel/panelWorld.test-fixture");
  return {
    insertSignatureDocument: async (payload: unknown) => {
      w.out.log.push(`insert ${JSON.stringify(payload)}`);
      if (w.state.world.insertError) {
        throw new Error("");
      }
      return { id: "s-new" };
    },
  };
});
vi.mock("@/components/ui/select", async () => {
  const s = await import("./signature-panel/panelStubs.test-fixture");
  return {
    Select: s.Select,
    SelectContent: s.Pass,
    SelectTrigger: s.Pass,
    SelectValue: s.SelectValue,
    SelectItem: s.SelectItem,
  };
});
vi.mock("@/components/signatures/SignatureLinkShareButtons", async () => ({
  SignatureLinkShareButtons: (
    await import("./signature-panel/panelStubs.test-fixture")
  ).ShareStub,
}));
vi.mock("@/components/signatures/SendSignatureDialog", async () => ({
  SendSignatureDialog: (
    await import("./signature-panel/panelStubs.test-fixture")
  ).SendDialogStub,
}));
vi.mock("sonner", async () => {
  const w = await import("./signature-panel/panelWorld.test-fixture");
  return {
    toast: {
      success: (m: string) => w.out.log.push(`toast ok ${m}`),
      error: (m: string) => w.out.log.push(`toast err ${m}`),
    },
  };
});

const RUNS = Number(process.env.PANEL_RUNS ?? 400);
const STEPS = 12;
// Pinned on the pre-split SendSignatureFromLeadPanel.tsx (develop); the split must keep it.
const DIGEST =
  "931c58f1be1bf3e5d09bf79b60355950177695a192a644b981c8354c1f5c36b2";

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-01T09:00:00Z") });
  vi.spyOn(window, "open").mockImplementation((url) => {
    out.log.push(`window.open ${String(url)}`);
    return null;
  });
});

afterAll(() => {
  vi.useRealTimers();
});

/** Plays one seeded run and returns its hash. */
async function playRun(seed: number): Promise<string> {
  const r = rng(seed);
  state.world = seededWorld(r);
  state.held = [];
  out.log = [];
  const { queryClient, wrapper: Wrapper } = createTestQueryHarness();
  const invalidate = queryClient.invalidateQueries.bind(queryClient);
  queryClient.invalidateQueries = ((filters?: InvalidateQueryFilters) => {
    out.log.push(`invalidate ${JSON.stringify(filters?.queryKey)}`);
    return invalidate(filters);
  }) as typeof queryClient.invalidateQueries;
  render(
    <MemoryRouter>
      <Wrapper>
        <SendSignatureFromLeadPanel
          lead={state.world.lead as never}
          tenantId={state.world.tenantId}
        />
      </Wrapper>
    </MemoryRouter>,
  );
  await settle();
  const trace: Array<unknown> = [document.body.innerHTML, out.log.splice(0)];
  for (let i = 0; i < STEPS; i++) {
    trace.push(step(r));
    await settle();
    trace.push(out.log.splice(0), document.body.innerHTML);
  }
  cleanup();
  return createHash("sha256").update(JSON.stringify(trace)).digest("hex");
}

describe("SendSignatureFromLeadPanel (characterization)", () => {
  it("plays the seeded runs to the pinned digest", async () => {
    const all = createHash("sha256");
    for (let i = Number(process.env.PANEL_FROM ?? 0); i < RUNS; i++) {
      const h = await playRun(i * 7919 + 1);
      if (process.env.CHAR_DUMP) {
        process.stdout.write(`run ${i} ${h}\n`);
      }
      all.update(h);
    }
    expect(all.digest("hex")).toBe(DIGEST);
  }, 600_000);
});
