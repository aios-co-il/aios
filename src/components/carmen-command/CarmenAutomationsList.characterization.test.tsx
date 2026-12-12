import { autoDb, autoRows } from "./CarmenAutomationsList.test-fixture";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { CarmenAutomationsList } from "./CarmenAutomationsList";

beforeEach(() => {
  autoDb.calls.length = 0;
  autoDb.rows = structuredClone(autoRows);
  autoDb.fail = "";
});

/** Render for a tenant (or none) and wait until the list settles. */
async function renderList(tenantId: string | null = "t1") {
  const view = render(
    withTestQuery(<CarmenAutomationsList tenantId={tenantId} />),
  );
  if (tenantId) {
    await waitFor(() =>
      expect(document.querySelector(".animate-spin")).toBeNull(),
    );
  }
  return view;
}

/** Markup without generated Radix ids. */
function html(el: Element) {
  return el.innerHTML.replace(/radix-:r\w+:/g, "radix-id");
}

describe("CarmenAutomationsList characterization", () => {
  it("lists Carmen automations with keywords and connections", async () => {
    const { container } = await renderList();
    expect(html(container)).toMatchSnapshot();
    expect(autoDb.calls).toMatchSnapshot();
  });

  it("shows no tenant and load errors", async () => {
    const none = await renderList(null);
    expect(html(none.container)).toMatchSnapshot();
    none.unmount();
    autoDb.fail = "automation_flow_steps.select";
    const failed = await renderList();
    await screen.findByText("נסה שוב");
    expect(html(failed.container)).toMatchSnapshot();
  });

  it("pauses and resumes automations, and reports a failed toggle", async () => {
    await renderList();
    fireEvent.click(
      screen.getByRole("switch", { name: "הפעלה של אוטומציה a1" }),
    );
    fireEvent.click(
      screen.getByRole("switch", { name: "הפעלה של אוטומציה a2" }),
    );
    await waitFor(() =>
      expect(autoDb.calls.filter((c) => c[0] === "toast")).toHaveLength(2),
    );
    autoDb.fail = "automations.update";
    fireEvent.click(
      screen.getByRole("switch", { name: "הפעלה של אוטומציה a3" }),
    );
    await waitFor(() =>
      expect(autoDb.calls.some((c) => c[0] === "toast!")).toBe(true),
    );
    expect(autoDb.calls.filter((c) => c[1] !== "select")).toMatchSnapshot();
  });

  it("creates a Carmen flow and opens it in the editor", async () => {
    await renderList();
    autoDb.calls.length = 0;
    fireEvent.click(
      screen.getByRole("button", { name: /אוטומציית כרמן חדשה/ }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(html(dialog)).toMatchSnapshot();
    expect(autoDb.calls).toMatchSnapshot();
  });

  it("opens an existing automation in the editor", async () => {
    await renderList();
    fireEvent.click(screen.getAllByRole("button", { name: /ערוך/ })[1]);
    const dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toMatchSnapshot();
  });

  it("reports a failed create", async () => {
    await renderList();
    autoDb.calls.length = 0;
    autoDb.fail = "automations.insert";
    fireEvent.click(
      screen.getByRole("button", { name: /אוטומציית כרמן חדשה/ }),
    );
    await waitFor(() =>
      expect(autoDb.calls.some((c) => c[0] === "toast!")).toBe(true),
    );
    expect(autoDb.calls).toMatchSnapshot();
  });
});
