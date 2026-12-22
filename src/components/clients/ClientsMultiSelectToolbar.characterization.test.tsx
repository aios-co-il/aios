/**
 * Characterization test for ClientsMultiSelectToolbar: seeded props, a fake
 * Supabase whose reads and writes can be held, clicks on every control, with
 * the DOM, the call log, toasts and the query cache hashed into one digest.
 */
import { createHash } from "node:crypto";
import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ClientsMultiSelectToolbar } from "./ClientsMultiSelectToolbar";
import {
  rng,
  seededProps,
  step,
  world,
  type ToolbarProps,
} from "./multi-select-toolbar/toolbarWorld.test-fixture";

vi.mock("@/integrations/supabase/client", async () => ({
  supabase: {
    from: (await import("./multi-select-toolbar/toolbarWorld.test-fixture"))
      .fakeFrom,
  },
}));
vi.mock("@/components/ui/popover", async () => {
  const s = await import("./multi-select-toolbar/toolbarStubs.test-fixture");
  return {
    Popover: s.Popover,
    PopoverTrigger: s.PopoverTrigger,
    PopoverContent: s.PopoverContent,
  };
});
vi.mock("sonner", async () => {
  const w = await import("./multi-select-toolbar/toolbarWorld.test-fixture");
  return {
    toast: {
      success: (m: string) => w.world.log.push(`toast ok ${m}`),
      error: (m: string) => w.world.log.push(`toast err ${m}`),
    },
  };
});

const RUNS = Number(process.env.TOOLBAR_RUNS ?? 600);
const STEPS = 14;
const DIGEST =
  "a62c81e5b82f38692dc53c7e996c305fc851012e47b10ab4a63cc788f4fbd410";

const harness: { reprop: () => void } = { reprop: () => undefined };

function Harness(props: { initial: ToolbarProps; r: () => number }) {
  const [p, setP] = useState(props.initial);
  harness.reprop = () => setP(seededProps(props.r));
  return (
    <ClientsMultiSelectToolbar
      selectedIds={p.selectedIds}
      totalCount={p.totalCount}
      tenantId={p.tenantId}
      onClearSelection={() => world.log.push("clear")}
      onSelectAll={
        p.withSelectAll ? () => world.log.push("select all") : undefined
      }
    />
  );
}

/** Lets held results, React Query's batched notifications and renders land. */
async function settle(): Promise<void> {
  for (let i = 0; i < 4; i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

/** The DOM without Radix's generated ids. */
function html(): string {
  return document.body.innerHTML.replace(/radix-:r\w+:/g, "radix");
}

/** Each cached query's key, data and invalidation. */
function cache(client: QueryClient): Array<unknown> {
  return client
    .getQueryCache()
    .getAll()
    .map((q) => [
      q.queryKey,
      q.state.data,
      q.state.isInvalidated,
      q.state.status,
    ])
    .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
}

function seededCache(client: QueryClient): void {
  for (const t of ["t1", "t2", null, undefined]) {
    client.setQueryData(["clients", t], [`clients of ${String(t)}`]);
    client.setQueryData(["client-onboarding", t], [`onboarding ${String(t)}`]);
  }
}

async function playRun(seed: number): Promise<string> {
  const r = rng(seed);
  world.r = r;
  world.log.length = 0;
  world.held.length = 0;
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  seededCache(client);
  render(
    <QueryClientProvider client={client}>
      <Harness initial={seededProps(r)} r={r} />
    </QueryClientProvider>,
  );
  await settle();
  const trace: Array<unknown> = [html(), world.log.splice(0), cache(client)];
  for (let i = 0; i < STEPS; i++) {
    trace.push(step(r, () => harness.reprop()));
    await settle();
    trace.push(world.log.splice(0), html(), cache(client));
  }
  cleanup();
  // Calls still held never settle, so they cannot reach the next run.
  world.held.length = 0;
  client.clear();
  return createHash("sha256").update(JSON.stringify(trace)).digest("hex");
}

describe("ClientsMultiSelectToolbar (characterization)", () => {
  it("plays the seeded runs to the pinned digest", async () => {
    const all = createHash("sha256");
    for (let i = Number(process.env.TOOLBAR_FROM ?? 0); i < RUNS; i++) {
      const h = await playRun(i * 7919 + 1);
      if (process.env.CHAR_DUMP) {
        process.stdout.write(`run ${i} ${h}\n`);
      }
      all.update(h);
    }
    expect(all.digest("hex")).toBe(DIGEST);
  }, 600_000);
});
