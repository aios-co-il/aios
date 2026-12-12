import { createHash } from "node:crypto";
import { cleanup, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MetricTrendChart } from "./MetricTrendChart";
import { makeTrendCase } from "./trend/trendCases.test-fixture";

vi.mock("../ReportTrendChart", async () => ({
  ReportTrendChart: (await import("./trend/trendCases.test-fixture"))
    .StubTrendChart,
}));

describe("MetricTrendChart characterization", () => {
  it("draws the same lines for 800 seeded scopes and metric pairs", () => {
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 800; seed++) {
      cleanup();
      const { container } = render(
        <MetricTrendChart {...makeTrendCase(seed)} />,
      );
      const h = createHash("sha256").update(container.innerHTML).digest("hex");
      digests.push(seed + ":" + h.slice(0, 12));
    }
    expect(digests).toMatchSnapshot();
  });
});
