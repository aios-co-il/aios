/**
 * Characterization test for LeadTagSelector, LeadTagBadges and
 * LeadTagBadgesEditable: seeded tags, backend answers and clicks, with the
 * DOM, backend calls and query cache after each step hashed into one digest.
 */
import { createHash } from "node:crypto";
import { act, cleanup, render } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  LeadTagBadges,
  LeadTagBadgesEditable,
  LeadTagSelector,
} from "./LeadTagSelector";
import { step } from "./lead-tags/tagsSteps.test-fixture";
import {
  out,
  rng,
  seededWorld,
  state,
} from "./lead-tags/tagsWorld.test-fixture";

vi.mock("@/integrations/supabase/client", async () => {
  const w = await import("./lead-tags/tagsWorld.test-fixture");
  return { supabase: { from: w.fakeFrom, auth: w.fakeAuth } };
});
vi.mock("@/hooks/useCurrentTenant", async () => {
  const w = await import("./lead-tags/tagsWorld.test-fixture");
  return { useCurrentTenant: () => ({ tenantId: w.state.world.tenantId }) };
});
vi.mock("@/components/ui/popover", async () => {
  const s = await import("./lead-tags/tagsStubs.test-fixture");
  return {
    Popover: s.Popover,
    PopoverTrigger: s.PopoverTrigger,
    PopoverContent: s.PopoverContent,
  };
});
vi.mock("@/components/chat/ChatTagsManager", async () => ({
  ChatTagsManager: (await import("./lead-tags/tagsStubs.test-fixture"))
    .TagsManagerStub,
}));
vi.mock("sonner", async () => {
  const w = await import("./lead-tags/tagsWorld.test-fixture");
  return {
    toast: {
      success: (m: string) => w.out.log.push(`toast ok ${m}`),
      error: (m: string) => w.out.log.push(`toast error ${m}`),
    },
  };
});

const RUNS = Number(process.env.TAGS_RUNS ?? 400);
const STEPS = 14;
const DIGEST =
  "621e8ff34e3003cb071b253fe9e998ab9132fcfb0ecc380e3f24b600a6b117b7";

beforeAll(() => {
  vi.spyOn(console, "error").mockImplementation((msg, err) => {
    out.log.push(`console ${String(msg)} ${(err as Error)?.message}`);
  });
});
afterAll(() => vi.restoreAllMocks());

async function settle(): Promise<void> {
  for (let i = 0; i < 10; i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

/** Every cached query, sorted, with its data and whether it was invalidated. */
function cacheDump(queryClient: QueryClient): Array<unknown> {
  return queryClient
    .getQueryCache()
    .getAll()
    .map((q) => [
      JSON.stringify(q.queryKey),
      q.state.data,
      q.state.isInvalidated,
    ])
    .sort((a, b) => String(a[0]).localeCompare(String(b[0])));
}

async function playRun(seed: number): Promise<string> {
  const r = rng(seed);
  state.world = seededWorld(r);
  state.held = [];
  out.log = [];
  const w = state.world;
  // gcTime Infinity keeps the seeded bulk tag maps, which have no observer here.
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false },
    },
  });
  if (w.seedBulk) {
    const map = { "lead-1": w.leadTagIds, "lead-2": ["tg-2"] };
    queryClient.setQueryData(["leads-tags-visible", w.tenantId, "p1"], map);
    queryClient.setQueryData(["leads-tags-table", w.tenantId], map);
  }
  render(
    <QueryClientProvider client={queryClient}>
      <LeadTagSelector leadId="lead-1" initialTagIds={w.initialTagIds} />
      <LeadTagBadges allTags={w.tags} tagIds={w.badgeTagIds} />
      <div
        data-testid="badges-editable"
        onClick={() => out.log.push("badge row click")}
      >
        <LeadTagBadgesEditable
          leadId="lead-1"
          allTags={w.tags}
          tagIds={w.badgeTagIds}
        />
      </div>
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

describe("LeadTagSelector (characterization)", () => {
  it("plays the seeded runs to the pinned digest", async () => {
    const all = createHash("sha256");
    for (let i = Number(process.env.TAGS_FROM ?? 0); i < RUNS; i++) {
      const h = await playRun(i * 7919 + 1);
      if (process.env.CHAR_DUMP) {
        process.stdout.write(`run ${i} ${h}\n`);
      }
      all.update(h);
    }
    expect(all.digest("hex")).toBe(DIGEST);
  }, 600_000);
});
