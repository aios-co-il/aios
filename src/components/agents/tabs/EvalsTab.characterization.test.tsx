import { evalsDb, evalRows } from "./EvalsTab.test-fixture";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { EvalsTab } from "./EvalsTab";

beforeEach(() => {
  evalsDb.calls.length = 0;
  evalsDb.fail = "";
  evalsDb.invokeResult = { passed: 3, total: 4, avg_score: 7.25 };
  evalsDb.rows = structuredClone(evalRows);
});

/** Render the tab and wait for both lists. */
async function renderTab() {
  const view = render(withTestQuery(<EvalsTab agent={{ id: "agent-a" }} />));
  await screen.findByText("זיהוי סיכון");
  await screen.findByText("completed");
  return view;
}

/** The markup without generated Radix ids. */
function html(el: Element) {
  return el.innerHTML.replace(/radix-:r\w+:/g, "radix-id");
}

/** Wait until the call log stops growing, then return a copy. */
async function settled() {
  let n = -1;
  while (n !== evalsDb.calls.length) {
    n = evalsDb.calls.length;
    await new Promise((r) => setTimeout(r, 20));
  }
  return evalsDb.calls.slice();
}

describe("EvalsTab characterization", () => {
  it("renders evals, runs and an opened run with its results", async () => {
    const { container } = await renderTab();
    expect(html(container)).toMatchSnapshot();
    fireEvent.click(screen.getByText("completed"));
    await screen.findByText("תואם");
    expect(html(container)).toMatchSnapshot();
    expect(await settled()).toMatchSnapshot();
  });

  it("renders the empty state", async () => {
    evalsDb.rows = {};
    const { container } = render(
      withTestQuery(<EvalsTab agent={{ id: "agent-a" }} />),
    );
    await screen.findByText("אין Evals.");
    await settled();
    expect(html(container)).toMatchSnapshot();
  });

  it("runs, fails to run, and deletes evals", async () => {
    await renderTab();
    await settled();
    evalsDb.calls.length = 0;
    fireEvent.click(screen.getAllByRole("button", { name: "הרץ" })[0]);
    await waitFor(() =>
      expect(evalsDb.calls.some((c) => c[0] === "toast")).toBe(true),
    );
    evalsDb.fail = "invoke";
    fireEvent.click(screen.getAllByRole("button", { name: "הרץ" })[1]);
    await waitFor(() =>
      expect(evalsDb.calls.filter((c) => c[0] === "toast")).toHaveLength(2),
    );
    evalsDb.fail = "agent_evals.delete";
    const trash = () =>
      screen.getAllByRole("button").filter((b) => !b.textContent);
    fireEvent.click(trash()[0]);
    await settled();
    evalsDb.fail = "";
    fireEvent.click(trash()[1]);
    expect(await settled()).toMatchSnapshot();
  });

  it("creates an eval, and keeps the dialog on a failed create", async () => {
    await renderTab();
    await settled();
    evalsDb.calls.length = 0;
    fireEvent.click(screen.getByRole("button", { name: "Eval חדש" }));
    const create = screen.getByRole("button", { name: "צור" });
    expect(create).toBeDisabled();
    fireEvent.change(
      screen.getByPlaceholderText("לדוגמה: זיהוי לקוחות בסיכון"),
      {
        target: { value: "בדיקה" },
      },
    );
    fireEvent.change(screen.getByDisplayValue(/מה הסטטוס/), {
      target: { value: '[{"input":"q","expected":"a"}]' },
    });
    evalsDb.fail = "agent_evals.insert";
    fireEvent.click(create);
    await waitFor(() =>
      expect(evalsDb.calls.some((c) => c[0] === "toast")).toBe(true),
    );
    expect(html(screen.getByRole("dialog"))).toMatchSnapshot();
    evalsDb.fail = "";
    fireEvent.click(screen.getByRole("button", { name: "צור" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(await settled()).toMatchSnapshot();
    fireEvent.click(screen.getByRole("button", { name: "Eval חדש" }));
    expect(
      screen.getByPlaceholderText("לדוגמה: זיהוי לקוחות בסיכון"),
    ).toHaveValue("");
    expect(screen.getByDisplayValue(/input/)).toBeInTheDocument();
  });
});

describe("EvalsTab run refresh", () => {
  it("reloads the run list after a run", async () => {
    await renderTab();
    await settled();
    evalsDb.calls.length = 0;
    fireEvent.click(screen.getAllByRole("button", { name: "הרץ" })[0]);
    const calls = await settled();
    expect(calls.some((c) => c[0] === "agent_eval_runs")).toBe(true);
  });
});
