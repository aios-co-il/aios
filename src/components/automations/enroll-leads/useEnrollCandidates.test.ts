import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { createTestQueryHarness } from "@/test/withTestQuery";

import { useEnrollCandidates } from "./useEnrollCandidates";

const ROWS_PER_TABLE = 1001;

vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "t1" }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: (table: string) => pagedTable(table) },
}));

/** A query builder whose `range` serves one page of a 1,001-row table. */
function pagedTable(table: string) {
  const builder = {
    select: () => builder,
    eq: () => builder,
    is: () => builder,
    not: () => builder,
    order: () => builder,
    range: async (from: number, to: number) => {
      const count = Math.max(0, Math.min(to, ROWS_PER_TABLE - 1) - from + 1);
      const data = Array.from({ length: count }, (_, i) =>
        table === "leads"
          ? { id: `lead-${from + i}` }
          : { entity_id: `lead-${from + i}` },
      );
      return { data, error: null };
    },
  };
  return builder;
}

describe("useEnrollCandidates", () => {
  it("reads past the first 1,000 leads and executions", async () => {
    const { wrapper } = createTestQueryHarness();

    const { result } = renderHook(
      () => useEnrollCandidates("auto-1", "proposal_sent"),
      {
        wrapper,
      },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.leads).toHaveLength(ROWS_PER_TABLE);
    expect(result.current.data?.enrolledLeadIds.has("lead-1000")).toBe(true);
  });
});
