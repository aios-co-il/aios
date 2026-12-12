import { viewDb, viewRows } from "./CarmenTasksView.test-fixture";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { FILTERS, type TaskFilter } from "@/lib/carmenTaskRows";
import { CarmenTasksView } from "./CarmenTasksView";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-11T12:00:00Z"));
  viewDb.calls.length = 0;
  viewDb.rows = structuredClone(viewRows);
  viewDb.systemJobsVisible = true;
  viewDb.maxParallel = 4;
  viewDb.fail = "";
});

/** Render on a filter; navigation and filter changes join the call log. */
function renderView(
  filter: TaskFilter = "all",
  tenantId: string | null = "t1",
) {
  return render(
    withTestQuery(
      <CarmenTasksView
        tenantId={tenantId}
        filter={filter}
        onFilterChange={(f) => viewDb.calls.push(["filter", f, null])}
        onNavigate={(p) => viewDb.calls.push(["navigate", p, null])}
      />,
    ),
  );
}

/** The pause switch in the card that shows `title`. */
function switchFor(title: string): HTMLElement {
  let el: HTMLElement | null = screen.getByText(title);
  while (el && el.querySelectorAll("[role='switch']").length !== 1) {
    el = el.parentElement;
  }
  return el!.querySelector("[role='switch']") as HTMLElement;
}

/** Markup without generated Radix ids. */
function html(el: Element) {
  return el.innerHTML.replace(/radix-:r\w+:/g, "radix-id");
}

describe("CarmenTasksView characterization", () => {
  it("renders every filter, with and without system jobs", async () => {
    const seen: Record<string, string> = {};
    for (const visible of [true, false]) {
      viewDb.systemJobsVisible = visible;
      for (const f of FILTERS) {
        const { container, unmount } = renderView(f.value);
        await waitFor(() =>
          expect(screen.getByLabelText("מקסימום משימות במקביל")).toHaveValue(
            "4",
          ),
        );
        seen[`${visible}:${f.value}`] = html(container);
        unmount();
      }
    }
    expect(seen).toMatchSnapshot();
  });

  it("searches and shows finished tasks", async () => {
    const { container } = renderView();
    fireEvent.change(screen.getByPlaceholderText("חיפוש"), {
      target: { value: "t" },
    });
    const searched = html(container);
    fireEvent.change(screen.getByPlaceholderText("חיפוש"), {
      target: { value: "" },
    });
    fireEvent.click(
      screen.getByText("הצגת משימות שהסתיימו").querySelector("button")!,
    );
    expect({ searched, finished: html(container) }).toMatchSnapshot();
  });

  it("toggles every source and reports a failure", async () => {
    renderView();
    for (const title of [
      "משימה t1",
      "משימה t3",
      "משימה g1",
      "משימה g2",
      "משימה a1",
      "משימה 42",
    ]) {
      const sw = switchFor(title);
      const before = viewDb.calls.length;
      fireEvent.click(sw);
      await waitFor(() =>
        expect(viewDb.calls.slice(before).some((c) => c[0] === "toast")).toBe(
          true,
        ),
      );
    }
    viewDb.fail = "agent_tasks";
    fireEvent.click(screen.getAllByRole("switch", { name: /השהיה|הפעלה/ })[0]);
    await waitFor(() =>
      expect(viewDb.calls.some((c) => c[1] === "error")).toBe(true),
    );
    expect(viewDb.calls.filter((c) => c[1] !== "select")).toMatchSnapshot();
  });

  it("navigates, changes filters and the parallel limit", async () => {
    renderView();
    await waitFor(() =>
      expect(screen.getByLabelText("מקסימום משימות במקביל")).toHaveValue("4"),
    );
    fireEvent.click(screen.getByText("משימה t2"));
    for (const f of FILTERS) {
      const chip = screen
        .queryAllByRole("button")
        .find((b) => b.textContent?.startsWith(f.label));
      if (chip) {
        fireEvent.click(chip);
      }
    }
    for (const b of screen.getAllByRole("button")) {
      if (/חדשה|הדופק של כרמן/.test(b.textContent ?? "")) {
        fireEvent.click(b);
      }
    }
    fireEvent.change(screen.getByLabelText("מקסימום משימות במקביל"), {
      target: { value: "8" },
    });
    await waitFor(() =>
      expect(viewDb.calls.some((c) => c[2] === "עודכן")).toBe(true),
    );
    expect(viewDb.calls).toMatchSnapshot();
  });
});
