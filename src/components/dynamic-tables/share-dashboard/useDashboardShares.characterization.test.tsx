/* eslint-disable @typescript-eslint/no-explicit-any -- loose fakes */
import { createHash } from "node:crypto";
import { act, renderHook } from "@testing-library/react";
import type { QueryClient } from "@tanstack/react-query";
import { afterAll, describe, expect, it, vi } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import { useDashboardShares } from "./useDashboardShares";
import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";
import {
  fakeFrom,
  fakeGetUser,
  makeSharesCase,
  rec,
  sh,
} from "./sharesCases.test-fixture";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (t: string) => fakeFrom(t),
    auth: { getUser: () => fakeGetUser() },
  },
}));
vi.mock("sonner", () => ({
  toast: {
    success: (m: unknown) => rec("toast.success", m),
    error: (m: unknown) => rec("toast.error", m),
  },
}));

vi.useFakeTimers({ toFake: ["Date"] });
vi.setSystemTime(new Date("2026-12-11T12:00:00Z"));
afterAll(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** Waits until React Query has no fetch or mutation running, then a few ticks more. */
async function settle(client: QueryClient) {
  for (let i = 0; i < 200; i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 2));
    });
    if (i >= 3 && client.isFetching() === 0 && client.isMutating() === 0) {
      return;
    }
  }
}

/** Runs one seeded flow and returns its digest. */
async function digestOf(seed: number): Promise<string> {
  sh.c = makeSharesCase(seed);
  sh.log = [];
  vi.spyOn(Math, "random").mockImplementation(prng(seed * 31 + 7));
  const { queryClient, wrapper } = createTestQueryHarness();
  vi.spyOn(queryClient, "invalidateQueries").mockImplementation(
    async (f: any) => void rec("invalidate", f),
  );
  const dash = { id: "d-1", name: sh.c.dashName, tenantId: "t-ui" };
  const { result, unmount } = renderHook(
    () => useDashboardShares(dash, sh.c.open, () => rec("onSlugSaved")),
    { wrapper },
  );
  await settle(queryClient);
  const seen: Array<unknown> = [result.current.sharesQuery.data ?? null];
  for (const a of sh.c.actions) {
    const h = result.current;
    if (a === "create") {
      h.createShare.mutate();
    } else if (a === "toggle-on" || a === "toggle-off") {
      h.toggleActive.mutate({ shareId: "s-1", isActive: a === "toggle-on" });
    } else if (a === "slug") {
      h.updateSlug.mutate({ shareId: "s-1", slug: "new-slug" });
    } else {
      h.deleteShare.mutate("s-1");
    }
    await settle(queryClient);
  }
  unmount();
  const state = JSON.stringify({ seen, log: sh.log });
  return createHash("sha256").update(state).digest("hex").slice(0, 16);
}

describe("useDashboardShares characterization", () => {
  it("makes the same calls and toasts for 200 seeded flows", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 200; seed++) {
      digests.push(seed + ":" + (await digestOf(seed)));
    }
    errSpy.mockRestore();
    expect(digests).toMatchSnapshot();
  }, 120_000);
});
