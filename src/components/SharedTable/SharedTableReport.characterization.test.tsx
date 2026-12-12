/* eslint-disable @typescript-eslint/no-explicit-any -- loose fakes */
import { createHash } from "node:crypto";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { SharedTableReport } from "./SharedTableReport";
import {
  logTrProps,
  tableReportCase,
  tr,
} from "./table-report/tableReportCases.test-fixture";

vi.mock("./useSharedTableData", () => ({
  useSharedTableData: (token: string, dates: unknown) => {
    logTrProps("data", { token, dates });
    return tr.c.answers[tr.c.step];
  },
}));
vi.mock("./SharedDataReport", async () => {
  const { DatesStub } =
    await import("./table-report/TableReportStubs.test-fixture");
  return {
    SharedDataReport: (p: any) => <DatesStub name="dataReport" {...p} />,
  };
});
vi.mock("./SharedSeoReport", async () => {
  const { DatesStub } =
    await import("./table-report/TableReportStubs.test-fixture");
  return { SharedSeoReport: (p: any) => <DatesStub name="seoReport" {...p} /> };
});
vi.mock("./SharedReportHeader", async () => {
  const { DatesStub } =
    await import("./table-report/TableReportStubs.test-fixture");
  return { SharedReportHeader: (p: any) => <DatesStub name="header" {...p} /> };
});

/** The report inside a host that holds the dates, or on its own. */
function Host() {
  const [dates, setDates] = useState({ filter: "last_30_days" });
  return tr.c.hosted ? (
    <SharedTableReport
      shareToken="tok"
      dates={dates}
      onDatesChange={(d) => {
        tr.log.push("host " + JSON.stringify(d));
        setDates(d);
      }}
      summaryOnly={tr.c.summaryOnly}
    />
  ) : (
    <SharedTableReport
      shareToken="tok"
      initialDateFilter={tr.c.initialDateFilter}
      summaryOnly={tr.c.summaryOnly}
    />
  );
}

/** Renders one seeded report through its answers, clicking date buttons. */
function digestOf(seed: number): string {
  tr.c = tableReportCase(seed);
  tr.c.step = 0;
  tr.log = [];
  tr.last = new Map();
  const { container, rerender } = render(<Host />);
  const shots = [container.innerHTML];
  for (let step = 0; step < tr.c.answers.length; step++) {
    tr.c.step = step;
    rerender(<Host />);
    shots.push(container.innerHTML);
    const button = container.querySelector("button");
    if (button && tr.c.clicks[step] < 0.6) {
      fireEvent.click(button);
      shots.push(container.innerHTML);
    }
  }
  cleanup();
  const state = JSON.stringify({ shots, log: tr.log });
  return createHash("sha256").update(state).digest("hex").slice(0, 12);
}

describe("SharedTableReport characterization", () => {
  it("shows the same state for 600 seeded shares", () => {
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 600; seed++) {
      digests.push(digestOf(seed));
    }
    expect(digests.join(" ").match(/.{1,130}/g)).toMatchSnapshot();
  }, 300_000);
});
