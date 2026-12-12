/**
 * Characterization test for LeadTableColumnsDialog: seeded `custom_fields`
 * rows in a fake Supabase that can hold calls, a changing tenant, and clicks
 * on the trigger, switches and labels, with the DOM, call log, toasts and
 * query cache hashed into one digest.
 */
import { createHash } from "node:crypto";
import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LeadTableColumnsDialog } from "./LeadTableColumnsDialog";
import { db } from "./table-columns/columnsDb.test-fixture";
import {
  TENANTS,
  pick,
  rng,
  seededRows,
  step,
  tenant,
} from "./table-columns/columnsWorld.test-fixture";

vi.mock("@/integrations/supabase/client", async () => ({
  supabase: {
    from: (await import("./table-columns/columnsDb.test-fixture")).fakeFrom,
  },
}));
vi.mock("@/hooks/useCurrentTenant", async () => {
  const w = await import("./table-columns/columnsWorld.test-fixture");
  return { useCurrentTenant: () => ({ tenantId: w.tenant.id }) };
});
vi.mock("@/hooks/use-toast", async () => {
  const d = await import("./table-columns/columnsDb.test-fixture");
  return {
    useToast: () => ({
      toast: (t: unknown) => d.db.log.push(`toast ${JSON.stringify(t)}`),
    }),
  };
});

const RUNS = Number(process.env.COLS_RUNS ?? 600);
const STEPS = 14;
const DIGEST =
  "329f0f54f900e1f1c17d227be734698a03d17cf13e9a6978b3bf84f7b9fc8579";

const harness: { reprop: () => void } = { reprop: () => undefined };

function Harness(props: { r: () => number; custom: boolean }) {
  const [, setTick] = useState(0);
  harness.reprop = () => {
    tenant.id = pick(props.r, TENANTS);
    setTick((t) => t + 1);
  };
  return (
    <LeadTableColumnsDialog
      trigger={props.custom ? <button type="button">עמודות</button> : undefined}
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

async function playRun(seed: number): Promise<string> {
  const r = rng(seed);
  db.r = r;
  db.log.length = 0;
  db.held.length = 0;
  db.nextId = 0;
  db.rows = seededRows(r);
  tenant.id = pick(r, TENANTS);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <Harness r={r} custom={r() < 0.3} />
    </QueryClientProvider>,
  );
  await settle();
  const trace: Array<unknown> = [html(), db.log.splice(0), cache(client)];
  for (let i = 0; i < STEPS; i++) {
    trace.push(step(r, () => harness.reprop()));
    await settle();
    trace.push(db.log.splice(0), html(), cache(client), db.rows);
  }
  cleanup();
  // Calls still held never settle, so they cannot reach the next run.
  db.held.length = 0;
  client.clear();
  return createHash("sha256").update(JSON.stringify(trace)).digest("hex");
}

describe("LeadTableColumnsDialog (characterization)", () => {
  it("plays the seeded runs to the pinned digest", async () => {
    const all = createHash("sha256");
    for (let i = Number(process.env.COLS_FROM ?? 0); i < RUNS; i++) {
      const h = await playRun(i * 7919 + 1);
      if (process.env.CHAR_DUMP) {
        process.stdout.write(`run ${i} ${h}\n`);
      }
      all.update(h);
    }
    expect(all.digest("hex")).toBe(DIGEST);
  }, 600_000);
});
