/* eslint-disable @typescript-eslint/no-explicit-any -- loose fakes */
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
  buildGaDashboardData: (input: any) => {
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
  useGaReportMode: (targets: any) => {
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
    GaChannelBreakdown: (p: any) => (
      <GaNamedStub name="GaChannelBreakdown" {...p} />
    ),
  };
});
vi.mock("./GaReport/GaDailyTrendChart", async () => {
  const { GaNamedStub } =
    await import("./GaReport/GaDashboardStubs.test-fixture");
  return {
    GaDailyTrendChart: (p: any) => (
      <GaNamedStub name="GaDailyTrendChart" {...p} />
    ),
  };
});
vi.mock("./GaReport/GaKpiStrip", async () => {
  const { GaNamedStub } =
    await import("./GaReport/GaDashboardStubs.test-fixture");
  return { GaKpiStrip: (p: any) => <GaNamedStub name="GaKpiStrip" {...p} /> };
});
vi.mock("./GaReport/GaPhoneCallsCard", async () => {
  const { GaNamedStub } =
    await import("./GaReport/GaDashboardStubs.test-fixture");
  return {
    GaPhoneCallsCard: (p: any) => (
      <GaNamedStub name="GaPhoneCallsCard" {...p} />
    ),
  };
});
vi.mock("./GaReport/GaSourcesBarChart", async () => {
  const { GaNamedStub } =
    await import("./GaReport/GaDashboardStubs.test-fixture");
  return {
    GaSourcesBarChart: (p: any) => (
      <GaNamedStub name="GaSourcesBarChart" {...p} />
    ),
  };
});
vi.mock("./GaReport/GaSourcesPie", async () => {
  const { GaNamedStub } =
    await import("./GaReport/GaDashboardStubs.test-fixture");
  return {
    GaSourcesPie: (p: any) => <GaNamedStub name="GaSourcesPie" {...p} />,
  };
});
vi.mock("./GaReport/GaSourcesTable", async () => {
  const { GaNamedStub } =
    await import("./GaReport/GaDashboardStubs.test-fixture");
  return {
    GaSourcesTable: (p: any) => <GaNamedStub name="GaSourcesTable" {...p} />,
  };
});
vi.mock("./GaReport/GaTopPagesTable", async () => {
  const { GaNamedStub } =
    await import("./GaReport/GaDashboardStubs.test-fixture");
  return {
    GaTopPagesTable: (p: any) => <GaNamedStub name="GaTopPagesTable" {...p} />,
  };
});

/** Renders one seeded dashboard, clicks stub buttons, then the parent's filter changes. */
function digestOf(seed: number): string {
  ga.c = gaDashboardCase(seed);
  ga.log = [];
  ga.last = new Map();
  /** The dashboard with the parent's filter and range. */
  function view(external: unknown, range: unknown) {
    return (
      <GoogleAnalyticsDashboard
        records={ga.c.records}
        externalDateFilter={external as string}
        externalCustomDateRange={range as any}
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
