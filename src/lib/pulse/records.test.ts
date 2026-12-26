import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchPulseCampaignRecords } from "./records";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));

const BOUNDS = {
  startDate: "2026-12-15",
  endDate: "2026-12-22",
  prevStartDate: "2026-11-17",
  prevEndDate: "2026-12-14",
  label: "",
};

/** Rows `from`..`to` of one table, as the RPC returns them. */
function page(tableId: string, from: number, to: number) {
  return Array.from({ length: to - from }, (_, index) => ({
    id: `row-${from + index}`,
    table_id: tableId,
    day: "2026-12-01",
    data: { date: "2026-12-01", spend: from + index },
  }));
}

describe("fetchPulseCampaignRecords", () => {
  beforeEach(() => {
    rpc.mockReset();
  });

  it("continues each page after the last row of the one before", async () => {
    rpc
      .mockResolvedValueOnce({ data: page("t1", 0, 1000), error: null })
      .mockResolvedValueOnce({ data: page("t1", 1000, 1200), error: null });

    const rows = await fetchPulseCampaignRecords(["t1", "t2"], BOUNDS);

    expect(rows.map((row) => row.data?.spend)).toEqual(
      Array.from({ length: 1200 }, (_, index) => index),
    );
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(rpc).toHaveBeenNthCalledWith(1, "pulse_campaign_records", {
      p_table_ids: ["t1", "t2"],
      p_from: "2026-11-17",
      p_to: "2026-12-22",
      p_limit: 1000,
    });
    expect(rpc).toHaveBeenNthCalledWith(
      2,
      "pulse_campaign_records",
      expect.objectContaining({
        p_after_table_id: "t1",
        p_after_day: "2026-12-01",
        p_after_id: "row-999",
      }),
    );
  });

  it("reads more than 40 tables in chunks", async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    const tableIds = Array.from({ length: 41 }, (_, index) => `t${index}`);

    await fetchPulseCampaignRecords(tableIds, BOUNDS);

    expect(rpc.mock.calls.map(([, args]) => args.p_table_ids.length)).toEqual([
      40, 1,
    ]);
  });

  it("throws when a page fails instead of returning part of the period", async () => {
    const error = new Error("statement timeout");
    rpc
      .mockResolvedValueOnce({ data: page("t1", 0, 1000), error: null })
      .mockResolvedValueOnce({ data: null, error });

    await expect(fetchPulseCampaignRecords(["t1"], BOUNDS)).rejects.toBe(error);
  });
});
