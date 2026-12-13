import { runsDb, runRows } from "./RunsTab.test-fixture";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { RunsTab } from "./RunsTab";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-11T12:00:00Z"));
  runsDb.calls.length = 0;
  runsDb.failInvoke = false;
  runsDb.rows = structuredClone(runRows);
});
afterEach(() => vi.useRealTimers());

/** Wait until the call log stops growing, then return a copy. */
async function settled() {
  let n = -1;
  while (n !== runsDb.calls.length) {
    n = runsDb.calls.length;
    await new Promise((r) => setTimeout(r, 20));
  }
  return runsDb.calls.slice();
}

describe("RunsTab characterization", () => {
  it("renders every run kind, then a selected run's steps", async () => {
    const { container } = render(
      withTestQuery(<RunsTab agent={{ id: "agent-a" }} />),
    );
    await screen.findByText("דוח שבועי");
    expect(container.innerHTML).toMatchSnapshot();
    fireEvent.click(screen.getByText("שליחה"));
    await screen.findByText(/timeout/);
    expect(container.innerHTML).toMatchSnapshot();
    expect(await settled()).toMatchSnapshot();
  });

  it("renders the empty states", async () => {
    runsDb.rows = { agent_runs: [{ ...runRows.agent_runs[0] }] };
    const { container } = render(
      withTestQuery(<RunsTab agent={{ id: "agent-a" }} />),
    );
    await screen.findByText("דוח שבועי");
    fireEvent.click(screen.getByText("דוח שבועי"));
    await screen.findByText("אין צעדים מתועדים");
    expect(container.innerHTML).toMatchSnapshot();
    runsDb.rows = {};
    const empty = render(withTestQuery(<RunsTab agent={{ id: "agent-b" }} />));
    await screen.findByText(/עדיין אין ריצות/);
    expect(empty.container.innerHTML).toMatchSnapshot();
  });

  it("replays finished runs only, and reports a failed replay", async () => {
    render(withTestQuery(<RunsTab agent={{ id: "agent-a" }} />));
    await screen.findByText("דוח שבועי");
    await settled();
    runsDb.calls.length = 0;
    const replays = () =>
      screen.getAllByRole("button").filter((b) => !b.textContent);
    expect(replays()).toHaveLength(2);
    fireEvent.click(replays()[0]);
    await settled();
    runsDb.failInvoke = true;
    fireEvent.click(replays()[1]);
    expect(await settled()).toMatchSnapshot();
    expect(
      screen.getByText("בחר ריצה כדי לראות את הצעדים"),
    ).toBeInTheDocument();
  });
});
