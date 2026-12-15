import { supervisorDb, supervisorRows } from "./SupervisorTab.test-fixture";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { stubRadixPointer } from "@/test/stubRadixPointer";
import { SupervisorTab } from "./SupervisorTab";

stubRadixPointer();
Element.prototype.scrollIntoView = () => {};

beforeEach(() => {
  supervisorDb.calls.length = 0;
  supervisorDb.fail = "";
  supervisorDb.tenantId = "tenant-a";
  supervisorDb.invokeResult = { delegations: [1, 2] };
  supervisorDb.rows = structuredClone(supervisorRows);
});

const agent = { id: "sup-1", name: "מנהל" };

/** The markup without generated Radix ids. */
function html(el: Element) {
  return el.innerHTML.replace(/radix-:r\w+:/g, "radix-id");
}

/** Wait until the call log stops growing, then return a copy. */
async function settled() {
  let n = -1;
  while (n !== supervisorDb.calls.length) {
    n = supervisorDb.calls.length;
    await new Promise((r) => setTimeout(r, 20));
  }
  return supervisorDb.calls.slice();
}

async function renderTab() {
  const view = render(withTestQuery(<SupervisorTab agent={agent} />));
  await screen.findByText("שאלות מחיר", { exact: false });
  await settled();
  supervisorDb.calls.length = 0;
  return view;
}

function toasts() {
  return supervisorDb.calls.filter((c) => c[0] === "toast");
}

function pick(name: string) {
  fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
  fireEvent.click(screen.getByRole("option", { name }));
}

describe("SupervisorTab characterization", () => {
  it("renders links and the candidate list", async () => {
    const { container } = render(
      withTestQuery(<SupervisorTab agent={agent} />),
    );
    await screen.findByText("שאלות מחיר", { exact: false });
    expect(await settled()).toMatchSnapshot();
    expect(html(container)).toMatchSnapshot();
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
      "סוכן מכירות",
      "סוכן תמיכה",
    ]);
  });

  it("renders the empty state with the run button disabled", async () => {
    supervisorDb.rows = {};
    const { container } = render(
      withTestQuery(<SupervisorTab agent={agent} />),
    );
    await screen.findByText("אין סוכנים-בנים. הוסף אחד למעלה.");
    await settled();
    fireEvent.change(screen.getByPlaceholderText(/מטרה/), {
      target: { value: "יעד" },
    });
    expect(screen.getByRole("button", { name: /הפעל/ })).toBeDisabled();
    expect(html(container)).toMatchSnapshot();
  });

  it("adds a child: no pick, failed insert, then success clears the form", async () => {
    await renderTab();
    fireEvent.click(screen.getByRole("button", { name: /הוסף/ }));
    await waitFor(() => expect(toasts()).toHaveLength(1));
    pick("סוכן תמיכה");
    fireEvent.change(screen.getByPlaceholderText("רמז ניתוב (אופציונלי)"), {
      target: { value: "תמיכה" },
    });
    supervisorDb.fail = "agent_supervisors.insert";
    fireEvent.click(screen.getByRole("button", { name: /הוסף/ }));
    await waitFor(() => expect(toasts()).toHaveLength(2));
    expect(screen.getByRole("combobox")).toHaveTextContent("סוכן תמיכה");
    supervisorDb.fail = "";
    fireEvent.click(screen.getByRole("button", { name: /הוסף/ }));
    await waitFor(() => expect(toasts()).toHaveLength(3));
    expect(await settled()).toMatchSnapshot();
    expect(screen.getByRole("combobox")).toHaveTextContent("בחר סוכן");
    expect(screen.getByPlaceholderText("רמז ניתוב (אופציונלי)")).toHaveValue(
      "",
    );
  });

  it("toggles and removes links", async () => {
    await renderTab();
    fireEvent.click(screen.getAllByRole("switch")[1]);
    await settled();
    supervisorDb.fail = "agent_supervisors.delete";
    function trash() {
      return screen.getAllByRole("button").filter((b) => !b.textContent);
    }
    fireEvent.click(trash()[0]);
    await settled();
    supervisorDb.fail = "";
    fireEvent.click(trash()[1]);
    expect(await settled()).toMatchSnapshot();
  });

  it("runs the supervisor, and reports a failed run", async () => {
    await renderTab();
    const run = screen.getByRole("button", { name: /הפעל/ });
    expect(run).toBeDisabled();
    fireEvent.change(screen.getByPlaceholderText(/מטרה/), {
      target: { value: "נתח לקוחות" },
    });
    fireEvent.click(run);
    await waitFor(() => expect(toasts()).toHaveLength(1));
    supervisorDb.fail = "invoke";
    fireEvent.click(screen.getByRole("button", { name: /הפעל/ }));
    await waitFor(() => expect(toasts()).toHaveLength(2));
    expect(await settled()).toMatchSnapshot();
  });

  it("refuses to add a child without a tenant", async () => {
    supervisorDb.tenantId = null;
    render(withTestQuery(<SupervisorTab agent={agent} />));
    await screen.findByText("שאלות מחיר", { exact: false });
    await settled();
    supervisorDb.rows.ai_agents = [];
    expect(screen.getByRole("combobox")).toHaveTextContent("בחר סוכן");
    expect(await settled()).toMatchSnapshot();
  });
});
