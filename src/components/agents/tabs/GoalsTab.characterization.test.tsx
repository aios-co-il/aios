import { goalsDb, goalRows } from "./GoalsTab.test-fixture";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { stubRadixPointer } from "@/test/stubRadixPointer";
import { GoalsTab } from "./GoalsTab";

beforeEach(() => {
  stubRadixPointer();
  Element.prototype.scrollIntoView = () => {};
  goalsDb.calls.length = 0;
  goalsDb.rows = structuredClone(goalRows);
  goalsDb.isLoading = false;
  goalsDb.creating = false;
});

/** The markup without generated Radix ids. */
function html(el: Element) {
  return el.innerHTML.replace(/radix-:r\w+:/g, "radix-id");
}

/** Pick an option in the Radix select at `index`. */
async function pick(index: number, name: string) {
  fireEvent.keyDown(screen.getAllByRole("combobox")[index], {
    key: "ArrowDown",
  });
  fireEvent.click(await screen.findByRole("option", { name }));
}

describe("GoalsTab characterization", () => {
  it("renders every goal, then each filter", async () => {
    const { container } = render(<GoalsTab agentId="agent-a" />);
    expect(html(container)).toMatchSnapshot();
    const seen: Array<string> = [];
    for (const name of ["פעילות", "מושהות", "הושלמו", "הכל"]) {
      await pick(0, name);
      seen.push(
        `${name}: ${[...container.querySelectorAll("h4")].map((h) => h.textContent).join(",")}`,
      );
    }
    expect(seen).toMatchSnapshot();
  });

  it("renders loading and empty states", () => {
    goalsDb.isLoading = true;
    const loading = render(<GoalsTab agentId="agent-a" />);
    expect(html(loading.container)).toMatchSnapshot();
    loading.unmount();
    goalsDb.isLoading = false;
    goalsDb.rows = [];
    const empty = render(<GoalsTab agentId="agent-a" />);
    expect(html(empty.container)).toMatchSnapshot();
  });

  it("marks done, pauses, resumes and deletes", () => {
    render(<GoalsTab agentId="agent-a" />);
    goalsDb.calls.length = 0;
    for (const title of ["סמן כהושלם", "השהה", "הפעל", "מחק"]) {
      for (const b of screen.getAllByTitle(title)) {
        fireEvent.click(b);
      }
    }
    expect(
      goalsDb.calls.filter((c) => c[0] !== "useAgentGoals"),
    ).toMatchSnapshot();
  });

  it("creates a goal with every field, then with defaults", async () => {
    render(<GoalsTab agentId="agent-a" />);
    goalsDb.calls.length = 0;
    fireEvent.click(screen.getByRole("button", { name: /מטרה חדשה/ }));
    const dialog = screen.getByRole("dialog");
    expect(screen.getByRole("button", { name: "צור מטרה" })).toBeDisabled();
    expect(html(dialog)).toMatchSnapshot();
    fireEvent.change(screen.getByPlaceholderText("מה הסוכן צריך להשיג?"), {
      target: { value: "יעד" },
    });
    fireEvent.change(dialog.querySelector("textarea")!, {
      target: { value: "פירוט" },
    });
    fireEvent.change(dialog.querySelector('input[type="date"]')!, {
      target: { value: "2027-01-15" },
    });
    await pick(0, "גבוהה");
    fireEvent.click(screen.getByRole("button", { name: "צור מטרה" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: /מטרה חדשה/ }));
    fireEvent.change(screen.getByPlaceholderText("מה הסוכן צריך להשיג?"), {
      target: { value: "שני" },
    });
    fireEvent.click(screen.getByRole("button", { name: "צור מטרה" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(goalsDb.calls.filter((c) => c[0] === "create")).toMatchSnapshot();
  });

  it("sends a null target date and medium priority by default", async () => {
    render(<GoalsTab agentId="agent-a" />);
    fireEvent.click(screen.getByRole("button", { name: /מטרה חדשה/ }));
    fireEvent.change(screen.getByPlaceholderText("מה הסוכן צריך להשיג?"), {
      target: { value: "רק כותרת" },
    });
    fireEvent.click(screen.getByRole("button", { name: "צור מטרה" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(goalsDb.calls.filter((c) => c[0] === "create")).toEqual([
      [
        "create",
        {
          title: "רק כותרת",
          description: "",
          priority: "medium",
          target_date: null,
        },
      ],
    ]);
  });

  it("shows the creating state", () => {
    goalsDb.creating = true;
    render(<GoalsTab agentId="agent-a" />);
    fireEvent.click(screen.getByRole("button", { name: /מטרה חדשה/ }));
    fireEvent.change(screen.getByPlaceholderText("מה הסוכן צריך להשיג?"), {
      target: { value: "x" },
    });
    expect(screen.getByRole("button", { name: "יוצר..." })).toBeDisabled();
  });
});
