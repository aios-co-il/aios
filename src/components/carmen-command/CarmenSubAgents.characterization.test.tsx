import { subAgentRows, subDb } from "./CarmenSubAgents.test-fixture";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { CarmenSubAgents } from "./CarmenSubAgents";

beforeEach(() => {
  subDb.calls.length = 0;
  subDb.fail = "";
  subDb.rows = structuredClone(subAgentRows);
});

/** Wait until the call log stops growing, then return a copy. */
async function settled() {
  let n = -1;
  while (n !== subDb.calls.length) {
    n = subDb.calls.length;
    await new Promise((r) => setTimeout(r, 20));
  }
  return subDb.calls.slice();
}

function renderScreen(
  props: { tenantId?: string | null; agentId?: string | null } = {},
) {
  const onNavigate = vi.fn();
  const onManageKeys = vi.fn();
  const view = render(
    withTestQuery(
      <CarmenSubAgents
        tenantId={props.tenantId === undefined ? "tenant-a" : props.tenantId}
        agentId={props.agentId ?? null}
        onNavigate={onNavigate}
        onManageKeys={onManageKeys}
      />,
    ),
  );
  return { ...view, onNavigate };
}

describe("CarmenSubAgents characterization", () => {
  it("lists sub-agents without Carmen and opens one", async () => {
    const { container, onNavigate } = renderScreen();
    expect(container.innerHTML).toMatchSnapshot();
    await screen.findByText("קופירייטר");
    expect(container.innerHTML).toMatchSnapshot();
    fireEvent.click(screen.getByText("אנליסט"));
    expect(onNavigate.mock.calls).toEqual([["settings/agents/a2"]]);
    expect(await settled()).toMatchSnapshot();
  });

  it("shows the empty state, and nothing loads without a tenant", async () => {
    subDb.rows = [subAgentRows[0]];
    const { container, unmount } = renderScreen();
    await screen.findByText("אין עדיין סוכני משנה.");
    expect(container.innerHTML).toMatchSnapshot();
    unmount();
    subDb.calls.length = 0;
    const none = renderScreen({ tenantId: null });
    await settled();
    expect([none.container.innerHTML, subDb.calls]).toMatchSnapshot();
  });

  it("opens the editor for an agent id, or says it was not found", async () => {
    const view = renderScreen({ agentId: "a1" });
    expect(view.container.innerHTML).toMatchSnapshot();
    await screen.findByText(/editor:a1/);
    expect(view.container.innerHTML).toMatchSnapshot();
    view.unmount();
    renderScreen({ agentId: "missing" });
    await screen.findByText("הסוכן לא נמצא.");
  });

  it("creates an agent: cancel, failed insert, then success", async () => {
    const { onNavigate } = renderScreen();
    await screen.findByText("קופירייטר");
    await settled();
    subDb.calls.length = 0;
    fireEvent.click(screen.getByRole("button", { name: /סוכן חדש/ }));
    fireEvent.change(screen.getByPlaceholderText("שם הסוכן"), {
      target: { value: "  טיוטה  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "ביטול" }));
    fireEvent.click(screen.getByRole("button", { name: /סוכן חדש/ }));
    expect(screen.getByPlaceholderText("שם הסוכן")).toHaveValue("  טיוטה  ");
    fireEvent.change(screen.getByPlaceholderText(/מה הוא עושה/), {
      target: { value: " כותב " },
    });
    subDb.fail = "insert";
    fireEvent.click(screen.getByRole("button", { name: "צור סוכן" }));
    await waitFor(() =>
      expect(subDb.calls.some((c) => c[0] === "toast")).toBe(true),
    );
    subDb.fail = "";
    fireEvent.click(screen.getByRole("button", { name: "צור סוכן" }));
    await waitFor(() => expect(onNavigate).toHaveBeenCalled());
    expect([onNavigate.mock.calls, await settled()]).toMatchSnapshot();
    expect(screen.queryByPlaceholderText("שם הסוכן")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /סוכן חדש/ }));
    expect(screen.getByPlaceholderText("שם הסוכן")).toHaveValue("");
    expect(screen.getByRole("button", { name: "צור סוכן" })).toBeDisabled();
  });
});
