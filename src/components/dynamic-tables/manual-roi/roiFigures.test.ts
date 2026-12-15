import { describe, expect, it } from "vitest";

import { manualRoiPayload, roiFigures } from "./roiFigures";

describe("roiFigures", () => {
  it("derives closing rate, cost per closure, profit and ROI", () => {
    const figures = roiFigures({
      spend: 1000,
      leads: 20,
      closures: "4",
      revenue: "3000",
    });

    expect(figures).toMatchObject({
      closingRate: 20,
      costPerClosure: 250,
      profit: 2000,
      roi: 200,
      hasData: true,
    });
  });

  it("treats empty inputs as no data and saves them as null", () => {
    expect(
      roiFigures({ spend: 0, leads: 0, closures: "", revenue: "" }),
    ).toMatchObject({ hasData: false, roi: 0 });
    expect(manualRoiPayload("", "abc")).toEqual({ closures: null, revenue: 0 });
  });
});
