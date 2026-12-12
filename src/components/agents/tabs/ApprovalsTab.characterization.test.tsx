import { approvalsDb, approvalRows } from "./ApprovalsTab.test-fixture";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { ApprovalsTab } from "./ApprovalsTab";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-12T00:00:00Z"));
  approvalsDb.calls.length = 0;
  approvalsDb.fail = "";
  approvalsDb.invokeResult = { success: true };
  approvalsDb.rows = structuredClone(approvalRows);
});

afterEach(() => {
  vi.useRealTimers();
});

/** The markup without generated Radix ids. */
function html(el: Element) {
  return el.innerHTML.replace(/radix-:r\w+:/g, "radix-id");
}

/** Wait until the call log stops growing, then return a copy. */
async function settled() {
  let n = -1;
  while (n !== approvalsDb.calls.length) {
    n = approvalsDb.calls.length;
    await new Promise((r) => setTimeout(r, 20));
  }
  return approvalsDb.calls.slice();
}

function renderTab() {
  return render(withTestQuery(<ApprovalsTab agent={{ id: "agent-a" }} />));
}

describe("ApprovalsTab characterization", () => {
  it("renders pending cards, then the history tab", async () => {
    const { container } = renderTab();
    await screen.findByText("send_message");
    expect(html(container)).toMatchSnapshot();
    await userEvent.click(screen.getByRole("tab", { name: "היסטוריה" }));
    await screen.findByText("fb_pause");
    expect(html(container)).toMatchSnapshot();
    expect(await settled()).toMatchSnapshot();
  });

  it("renders the loading and empty states of both tabs", async () => {
    approvalsDb.rows = [];
    const { container } = renderTab();
    expect(html(container)).toMatchSnapshot();
    await screen.findByText("אין בקשות ממתינות");
    expect(html(container)).toMatchSnapshot();
    await userEvent.click(screen.getByRole("tab", { name: "היסטוריה" }));
    await screen.findByText("אין היסטוריה");
    expect(html(container)).toMatchSnapshot();
  });

  it("approves a Carmen row and rejects a run row, then reloads", async () => {
    renderTab();
    await screen.findByText("send_message");
    await settled();
    approvalsDb.calls.length = 0;
    const approve = screen.getAllByRole("button", { name: /אשר/ });
    expect(approve).toHaveLength(2);
    fireEvent.click(approve[0]);
    await waitFor(() =>
      expect(approvalsDb.calls.some((c) => c[0] === "toast")).toBe(true),
    );
    approvalsDb.invokeResult = { error: "boom" };
    fireEvent.click(screen.getAllByRole("button", { name: /דחה/ })[1]);
    await waitFor(() =>
      expect(approvalsDb.calls.filter((c) => c[0] === "toast")).toHaveLength(2),
    );
    expect(await settled()).toMatchSnapshot();
  });
});
