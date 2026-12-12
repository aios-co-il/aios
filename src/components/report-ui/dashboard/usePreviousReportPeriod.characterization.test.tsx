import { createHash } from "node:crypto";
import { renderHook, waitFor } from "@testing-library/react";
import { afterAll, describe, expect, it, vi } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import {
  usePreviousDashboardRecords,
  usePreviousReportPeriod,
} from "./usePreviousReportPeriod";
import {
  fakeInvoke,
  fakeWoo,
  makePreviousCase,
  pp,
} from "./previous/previousPeriodCases.test-fixture";

process.env.TZ = "Asia/Jerusalem";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: {
      invoke: (p: string, o: unknown) => fakeInvoke(p, o),
    },
  },
}));
vi.mock("@/lib/wooDashboardQueries", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  fetchWooDashboardSummary: (c: string, r: unknown) => fakeWoo(c, r),
}));

vi.useFakeTimers({ toFake: ["Date"] });
vi.setSystemTime(new Date("2026-12-11T12:00:00Z"));
afterAll(() => vi.useRealTimers());

/** Runs both hooks for one seed and returns what they settled on. */
async function digestOf(seed: number): Promise<string> {
  pp.c = makePreviousCase(seed);
  pp.log = [];
  const { wrapper } = createTestQueryHarness();
  const period = renderHook(() => usePreviousReportPeriod(pp.c), { wrapper });
  const records = renderHook(() => usePreviousDashboardRecords(pp.c), {
    wrapper,
  });
  // Let every query either finish or fail.
  await waitFor(() => expect(true).toBe(true));
  for (let i = 0; i < 5; i++) {
    await new Promise((r) => setTimeout(r, 5));
  }
  const state = JSON.stringify({
    period: period.result.current,
    records: records.result.current,
    calls: [...pp.log].sort(),
  });
  period.unmount();
  records.unmount();
  return createHash("sha256").update(state).digest("hex").slice(0, 16);
}

describe("usePreviousReportPeriod characterization", () => {
  it("loads and builds the same previous period for 300 seeded dashboards", async () => {
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 300; seed++) {
      digests.push(seed + ":" + (await digestOf(seed)));
    }
    expect(digests).toMatchSnapshot();
  }, 120_000);
});
