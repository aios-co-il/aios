import {
  accessDb,
  accessRows,
  accessAgent,
} from "./AgentAccessTab.test-fixture";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { AgentAccessTab } from "./AgentAccessTab";

beforeEach(() => {
  accessDb.calls.length = 0;
  accessDb.tenantId = "tenant-a";
  accessDb.failUpdate = false;
  accessDb.rows = structuredClone(accessRows);
});

/** Wait until the call log stops growing, then return a copy. */
async function settled() {
  let n = -1;
  while (n !== accessDb.calls.length) {
    n = accessDb.calls.length;
    await new Promise((r) => setTimeout(r, 20));
  }
  return accessDb.calls.slice();
}

/** The switch in the row whose sub-label is `sub`. */
function switchFor(sub: string) {
  let el: HTMLElement | null = screen.getByText(sub);
  while (el && el.querySelectorAll("[role=switch]").length !== 1) {
    el = el.parentElement;
  }
  return el!.querySelector("[role=switch]") as HTMLElement;
}

describe("AgentAccessTab characterization", () => {
  it("renders tools, deduped skins and MCP rows with the saved switches", async () => {
    const { container } = render(
      withTestQuery(<AgentAccessTab agent={accessAgent} />),
    );
    await screen.findByText("מכירות שלנו");
    await screen.findByText("github");
    expect(await settled()).toMatchSnapshot();
    expect(container.innerHTML).toMatchSnapshot();
  });

  it("renders the empty states without a tenant", async () => {
    accessDb.tenantId = null;
    const { container } = render(
      withTestQuery(<AgentAccessTab agent={accessAgent} />),
    );
    expect(await settled()).toEqual([]);
    expect(container.innerHTML).toMatchSnapshot();
  });

  it("toggles each kind and saves, then reports a failed save", async () => {
    render(withTestQuery(<AgentAccessTab agent={accessAgent} />));
    await screen.findByText("github");
    await settled();
    accessDb.calls.length = 0;
    for (const sub of [
      "list_leads",
      "create_task",
      "ads",
      "sales",
      "error",
      "connected",
    ]) {
      fireEvent.click(switchFor(sub));
    }
    expect(screen.getByText(/מכובים/).textContent).toMatchSnapshot();
    fireEvent.click(screen.getByRole("button", { name: /שמור גישות/ }));
    await settled();
    accessDb.failUpdate = true;
    fireEvent.click(switchFor("connected"));
    fireEvent.click(screen.getByRole("button", { name: /שמור גישות/ }));
    expect(await settled()).toMatchSnapshot();
  });
});
