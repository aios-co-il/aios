import type { buildGaDashboardData } from "./GaReport/gaDashboardData";
import type { useGaReportMode } from "./GaReport/useGaReportMode";
import { createHash } from "node:crypto";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { useState } from "react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  ga,
  gaDashboardCase,
  logGaProps,
} from "./GaReport/gaDashboardCases.test-fixture";
import { GoogleAnalyticsDashboard } from "./GoogleAnalyticsDashboard";

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 11, 12));
});
afterAll(() => vi.useRealTimers());

vi.mock("./GaReport/gaDashboardData", () => ({
  buildGaDashboardData: (input: Parameters<typeof buildGaDashboardData>[0]) => {
    logGaProps("build", { ...input, records: input.records.length });
    return {
      totals: { sessions: 1 },
      prevTotals: input.showComparison ? { sessions: 0 } : null,
      trafficBreakdown: [],
      phoneCallEvents: ga.c.phone ? [{ id: "e" }] : [],
      trafficSources: [],
      dailyData: [],
      topPages: ga.c.pages ? [{ page: "/" }] : [],
    };
  },
}));
vi.mock("./GaReport/useGaReportMode", () => ({
  useGaReportMode: (targets: Parameters<typeof useGaReportMode>[0]) => {
    logGaProps("modeTargets", targets);
    const [reportMode, setMode] = useState(
      targets.defaultReportMode ?? "ecommerce",
    );
    return { reportMode, changeReportMode: setMode };
  },
}));
vi.mock("./GaReport/GaDateFilters", async () => ({
  GaDateFilters: (await import("./GaReport/GaDashboardStubs.test-fixture"))
    .GaDateFiltersStub,
}));
vi.mock("./GaReport/GaReportModeToggle", async () => ({
  GaReportModeToggle: (await import("./GaReport/GaDashboardStubs.test-fixture"))
    .GaModeStub,
}));
vi.mock("./GaReport/GaChannelBreakdown", async () => {
  const { GaNamedStub } =
    await import("./GaReport/GaDashboardStubs.test-fixture");
  return {
    GaChannelBreakdown: (
      p: Parameters<
        typeof import("./GaReport/GaChannelBreakdown").GaChannelBreakdown
      >[0],
    ) => <GaNamedStub name="GaChannelBreakdown" {...p} />,
  };
});
vi.mock("./GaReport/GaDailyTrendChart", async () => {
  const { GaNamedStub } =
    await import("./GaReport/GaDashboardStubs.test-fixture");
  return {
    GaDailyTrendChart: (
      p: Parameters<
        typeof import("./GaReport/GaDailyTrendChart").GaDailyTrendChart
      >[0],
    ) => <GaNamedStub name="GaDailyTrendChart" {...p} />,
  };
});
vi.mock("./GaReport/GaKpiStrip", async () => {
  const { GaNamedStub } =
    await import("./GaReport/GaDashboardStubs.test-fixture");
  return {
    GaKpiStrip: (
      p: Parameters<typeof import("./GaReport/GaKpiStrip").GaKpiStrip>[0],
    ) => <GaNamedStub name="GaKpiStrip" {...p} />,
  };
});
vi.mock("./GaReport/GaPhoneCallsCard", async () => {
  const { GaNamedStub } =
    await import("./GaReport/GaDashboardStubs.test-fixture");
  return {
    GaPhoneCallsCard: (
      p: Parameters<
        typeof import("./GaReport/GaPhoneCallsCard").GaPhoneCallsCard
      >[0],
    ) => <GaNamedStub name="GaPhoneCallsCard" {...p} />,
  };
});
vi.mock("./GaReport/GaSourcesBarChart", async () => {
  const { GaNamedStub } =
    await import("./GaReport/GaDashboardStubs.test-fixture");
  return {
    GaSourcesBarChart: (
      p: Parameters<
        typeof import("./GaReport/GaSourcesBarChart").GaSourcesBarChart
      >[0],
    ) => <GaNamedStub name="GaSourcesBarChart" {...p} />,
  };
});
vi.mock("./GaReport/GaSourcesPie", async () => {
  const { GaNamedStub } =
    await import("./GaReport/GaDashboardStubs.test-fixture");
  return {
    GaSourcesPie: (
      p: Parameters<typeof import("./GaReport/GaSourcesPie").GaSourcesPie>[0],
    ) => <GaNamedStub name="GaSourcesPie" {...p} />,
  };
});
vi.mock("./GaReport/GaSourcesTable", async () => {
  const { GaNamedStub } =
    await import("./GaReport/GaDashboardStubs.test-fixture");
  return {
    GaSourcesTable: (
      p: Parameters<
        typeof import("./GaReport/GaSourcesTable").GaSourcesTable
      >[0],
    ) => <GaNamedStub name="GaSourcesTable" {...p} />,
  };
});
vi.mock("./GaReport/GaTopPagesTable", async () => {
  const { GaNamedStub } =
    await import("./GaReport/GaDashboardStubs.test-fixture");
  return {
    GaTopPagesTable: (
      p: Parameters<
        typeof import("./GaReport/GaTopPagesTable").GaTopPagesTable
      >[0],
    ) => <GaNamedStub name="GaTopPagesTable" {...p} />,
  };
});

/** Renders one seeded dashboard, clicks stub buttons, then the parent's filter changes. */
function digestOf(seed: number): string {
  ga.c = gaDashboardCase(seed);
  ga.log = [];
  ga.last = new Map();
  /** The dashboard with the parent's filter and range. */
  function view(
    external: typeof ga.c.external,
    range: typeof ga.c.externalRange,
  ) {
    return (
      <GoogleAnalyticsDashboard
        records={ga.c.records}
        externalDateFilter={external}
        externalCustomDateRange={range}
        tableId="t1"
        relatedTableIds={["t2"]}
        dashboardId="d1"
        defaultReportMode={ga.c.defaultReportMode}
      />
    );
  }
  const { container, rerender } = render(
    view(ga.c.external, ga.c.externalRange),
  );
  const shots = [container.innerHTML];
  for (const pick of ga.c.clicks) {
    const buttons = [...container.querySelectorAll("button")];
    if (buttons.length === 0) {
      break;
    }
    const el = buttons[Math.floor(pick * buttons.length)];
    ga.log.push("click " + el.textContent);
    fireEvent.click(el);
    shots.push(container.innerHTML);
  }
  if (ga.c.later) {
    rerender(view(ga.c.later.external, ga.c.later.range));
    shots.push(container.innerHTML);
  }
  cleanup();
  const state = JSON.stringify({ shots, log: ga.log });
  return createHash("sha256").update(state).digest("hex").slice(0, 12);
}

describe("GoogleAnalyticsDashboard characterization", () => {
  it("wires the same periods and props for 500 seeded dashboards", () => {
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 500; seed++) {
      digests.push(digestOf(seed));
    }
    expect(digests.join(" ").match(/.{1,130}/g)).toMatchSnapshot();
  }, 300_000);
});
