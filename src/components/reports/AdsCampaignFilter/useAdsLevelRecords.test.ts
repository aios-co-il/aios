import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { AdsEntityLevel } from "@/lib/adsEntityLevel";
import { useAdsLevelRecords } from "./useAdsLevelRecords";

/** A row of campaign `campaignId` at one level. */
function row(level: "campaign" | "ad", campaignId: string) {
  return {
    id: `${level}-${campaignId}`,
    data: { entity_level: level, campaign_id: campaignId, spend: 1 },
  };
}

const records = [
  row("campaign", "c1"),
  row("campaign", "c2"),
  row("ad", "c1"),
  row("ad", "c2"),
];

/** The hook at a level the test changes through `rerender`. */
function renderAtLevel(level: AdsEntityLevel) {
  return renderHook(
    ({ shown }: { shown: AdsEntityLevel }) =>
      useAdsLevelRecords(records, shown),
    { initialProps: { shown: level } },
  );
}

describe("useAdsLevelRecords", () => {
  it("cuts the shown and the previous period to the level and picked campaign", () => {
    const { result } = renderAtLevel("ad");

    act(() => result.current.campaignFilter.onChange("c2"));

    expect(result.current.levelRecords).toEqual([records[3]]);
    expect(result.current.previousAtLevel(records)).toEqual([records[3]]);
  });

  it("keeps the campaign level whole whatever the pick", () => {
    const { result, rerender } = renderAtLevel("ad");

    act(() => result.current.campaignFilter.onChange("c2"));
    rerender({ shown: "campaign" });

    expect(result.current.levelRecords).toEqual(records.slice(0, 2));
    expect(result.current.previousAtLevel(records)).toEqual(
      records.slice(0, 2),
    );
  });

  it("keeps every record of a non-ads report", () => {
    const { result } = renderHook(() =>
      useAdsLevelRecords(records, "ad", false),
    );

    expect(result.current.levelRecords).toEqual(records);
  });
});
