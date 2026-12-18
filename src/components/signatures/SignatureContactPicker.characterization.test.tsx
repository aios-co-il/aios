/**
 * Characterization test for SignatureContactPicker: seeded leads, clients,
 * contacts, backend answers and clicks, with the DOM, backend calls, picks and
 * query cache after each step hashed into one digest.
 */
import { createHash } from "node:crypto";
import { act, cleanup, render } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import SignatureContactPicker from "./SignatureContactPicker";
import { step } from "./contact-picker/pickerSteps.test-fixture";
import {
  out,
  rng,
  seededWorld,
  state,
} from "./contact-picker/pickerWorld.test-fixture";

vi.mock("@/integrations/supabase/client", async () => {
  const w = await import("./contact-picker/pickerWorld.test-fixture");
  return { supabase: { from: w.fakeFrom } };
});
vi.mock("@/components/ui/popover", async () => {
  const s = await import("./contact-picker/pickerStubs.test-fixture");
  return {
    Popover: s.Popover,
    PopoverTrigger: s.PopoverTrigger,
    PopoverContent: s.PopoverContent,
  };
});
vi.mock("@/components/ui/select", async () => {
  const s = await import("./contact-picker/pickerStubs.test-fixture");
  return {
    Select: s.Select,
    SelectContent: s.SelectPart,
    SelectItem: s.SelectItem,
    SelectTrigger: s.SelectPart,
    SelectValue: s.SelectPart,
  };
});

const RUNS = Number(process.env.PICKER_RUNS ?? 600);
const STEPS = 14;
const DIGEST =
  "9e7ac42b83efa37193afd0457e9f96642493e53f070bb4349c1ba734c17558c0";

beforeAll(() => {
  vi.spyOn(console, "error").mockImplementation((msg, err) => {
    out.log.push(`console ${String(msg)} ${(err as Error)?.message}`);
  });
});
afterAll(() => vi.restoreAllMocks());

async function settle(): Promise<void> {
  for (let i = 0; i < 6; i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

/** Every cached query, sorted, with its status, data and error. */
function cacheDump(queryClient: QueryClient): Array<unknown> {
  return queryClient
    .getQueryCache()
    .getAll()
    .map((q) => [
      JSON.stringify(q.queryKey),
      q.state.status,
      q.state.data,
      (q.state.error as Error | null)?.message,
    ])
    .sort((a, b) => String(a[0]).localeCompare(String(b[0])));
}

async function playRun(seed: number): Promise<string> {
  const r = rng(seed);
  state.world = seededWorld(r);
  state.held = [];
  out.log = [];
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <SignatureContactPicker
        tenantId={state.world.tenantId}
        onSelect={(c) => out.log.push(`select ${JSON.stringify(c)}`)}
      />
    </QueryClientProvider>,
  );
  await settle();
  const trace: Array<unknown> = [document.body.innerHTML, out.log.splice(0)];
  for (let i = 0; i < STEPS; i++) {
    trace.push(step(r));
    await settle();
    trace.push(
      out.log.splice(0),
      document.body.innerHTML,
      cacheDump(queryClient),
    );
  }
  cleanup();
  queryClient.clear();
  return createHash("sha256").update(JSON.stringify(trace)).digest("hex");
}

describe("SignatureContactPicker (characterization)", () => {
  it("plays the seeded runs to the pinned digest", async () => {
    const all = createHash("sha256");
    for (let i = Number(process.env.PICKER_FROM ?? 0); i < RUNS; i++) {
      const h = await playRun(i * 7919 + 1);
      if (process.env.CHAR_DUMP) {
        process.stdout.write(`run ${i} ${h}\n`);
      }
      all.update(h);
    }
    expect(all.digest("hex")).toBe(DIGEST);
  }, 600_000);
});
