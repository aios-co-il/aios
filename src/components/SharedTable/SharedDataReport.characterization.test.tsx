/* eslint-disable @typescript-eslint/no-explicit-any -- loose fakes */
import { createHash } from "node:crypto";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import {
  logProps,
  sharedReportCase,
  sr,
} from "./data-report/sharedReportCases.test-fixture";
import { SharedDataReport } from "./SharedDataReport";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("./useSharedPreviousPeriod", () => ({
  useSharedPreviousPeriod: (
    token: string,
    dates: unknown,
    enabled: boolean,
  ) => {
    logProps("previousPeriod", { token, dates, enabled });
    const p = sr.c.previous;
    return enabled
      ? { ...p, records: p.records === "same" ? sr.c.data.records : p.records }
      : { records: null, failed: p.failed };
  },
}));
vi.mock("./SharedReportHeader", async () => ({
  SharedReportHeader: (
    await import("./data-report/SharedReportStubs.test-fixture")
  ).HeaderStub,
}));
vi.mock("./SharedAdsSummary", async () => ({
  SharedAdsSummary: (
    await import("./data-report/SharedReportStubs.test-fixture")
  ).AdsSummaryStub,
}));
vi.mock("./SharedDataReportParts", async () => {
  const { NamedStub } =
    await import("./data-report/SharedReportStubs.test-fixture");
  return {
    PreviousPeriodFailed: (p: any) => <NamedStub name="failed" {...p} />,
    SharedAdsOtherView: (p: any) => <NamedStub name="otherView" {...p} />,
    SharedReportFooter: (p: any) => <NamedStub name="footer" {...p} />,
  };
});
vi.mock("./SharedKpiCards", async () => {
  const { NamedStub } =
    await import("./data-report/SharedReportStubs.test-fixture");
  return { SharedKpiCards: (p: any) => <NamedStub name="kpis" {...p} /> };
});
vi.mock("./SharedAnalyticsDaily", async () => {
  const { NamedStub } =
    await import("./data-report/SharedReportStubs.test-fixture");
  return {
    SharedAnalyticsDaily: (p: any) => <NamedStub name="daily" {...p} />,
  };
});
vi.mock("./SharedGenericTable", async () => {
  const { NamedStub } =
    await import("./data-report/SharedReportStubs.test-fixture");
  return {
    SharedGenericTable: (p: any) => <NamedStub name="generic" {...p} />,
  };
});

/** The report over a parent that keeps the picked dates. */
function Harness() {
  const [dates, setDates] = useState(sr.c.dates);
  return (
    <SharedDataReport
      shareToken="tok"
      data={sr.c.data}
      table={sr.c.table}
      dates={dates}
      onDatesChange={setDates}
      ready={sr.c.ready}
      summaryOnly={sr.c.summaryOnly}
    />
  );
}

/** Renders one seeded report, clicks seeded stub buttons, hashes the log. */
function digestOf(seed: number): string {
  sr.c = sharedReportCase(seed);
  sr.log = [];
  sr.last = new Map();
  const { container } = render(withTestQuery(<Harness />));
  const shots = [container.innerHTML];
  for (const pick of sr.c.actions) {
    const buttons = [...container.querySelectorAll("button")];
    if (buttons.length === 0) {
      break;
    }
    const el = buttons[Math.floor(pick * buttons.length)];
    sr.log.push("click " + el.textContent);
    fireEvent.click(el);
    shots.push(container.innerHTML);
  }
  cleanup();
  const state = JSON.stringify({ shots, log: sr.log });
  return createHash("sha256").update(state).digest("hex").slice(0, 12);
}

describe("SharedDataReport characterization", () => {
  it("wires the same props for 400 seeded reports", () => {
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 400; seed++) {
      digests.push(digestOf(seed));
    }
    expect(digests.join(" ").match(/.{1,130}/g)).toMatchSnapshot();
  }, 300_000);
});
