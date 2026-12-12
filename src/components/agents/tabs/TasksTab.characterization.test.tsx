import { tasksDb, sampleTasks } from "./TasksTab.test-fixture";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { stubRadixPointer } from "@/test/stubRadixPointer";
import { TasksTab } from "./TasksTab";

const agent = { id: "agent-a", name: "כרמן" };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-11T12:00:00Z"));
  stubRadixPointer();
  Element.prototype.scrollIntoView = () => {};
  tasksDb.calls.length = 0;
  tasksDb.rows = sampleTasks.map((t) => ({ ...t }));
});

/** Render the tab and wait for the task list. */
async function renderTab(hideFullViewLink = false) {
  const view = render(
    withTestQuery(
      <TasksTab agent={agent} hideFullViewLink={hideFullViewLink} />,
    ),
  );
  await screen.findByText("שלח דוח");
  return view;
}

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

describe("TasksTab characterization", () => {
  it("renders every task card and the full-view link", async () => {
    const { container } = await renderTab();
    expect(html(container)).toMatchSnapshot();
    fireEvent.click(screen.getByRole("button", { name: "תצוגה מלאה" }));
    expect(tasksDb.calls).toMatchSnapshot();
  });

  it("hides the full-view link when embedded", async () => {
    await renderTab(true);
    expect(screen.queryByRole("button", { name: "תצוגה מלאה" })).toBeNull();
  });

  it("filters by every option", async () => {
    const { container } = await renderTab();
    const seen: Record<string, string> = {};
    for (const name of [
      "ממתינות",
      "מתוזמנות",
      "רצות",
      "הושלמו",
      "נכשלו",
      "חוזרות",
    ]) {
      await pick(0, name);
      seen[name] = html(container.querySelector(".grid")!);
    }
    expect(seen).toMatchSnapshot();
  });

  it("expands the last run output", async () => {
    await renderTab();
    const triggers = screen.getAllByText("הצג תוצאת ריצה אחרונה ▾");
    for (const t of triggers) {
      fireEvent.click(t);
    }
    const out = [...document.querySelectorAll("pre")].map((p) => p.textContent);
    expect(out).toMatchSnapshot();
  });

  it("runs, deletes and schedules the reminder test", async () => {
    await renderTab();
    const user = userEvent.setup();
    await user.click(screen.getAllByTitle("הפעל")[0]);
    await user.click(screen.getAllByTitle("מחק")[1]);
    await user.click(screen.getByTitle("בדיקה: יוצר תזכורת לעוד 2 דקות"));
    await waitFor(() =>
      expect(tasksDb.calls.filter((c) => c[0] === "toast")).toHaveLength(3),
    );
    expect(tasksDb.calls).toMatchSnapshot();
  });

  it("creates tasks of each schedule type", async () => {
    await renderTab();
    const user = userEvent.setup();
    const kinds: Array<[string, (() => Promise<void>) | null]> = [
      ["מיידי", null],
      [
        "מתוזמן (פעם אחת)",
        async () => {
          fireEvent.change(
            document.querySelector('input[type="datetime-local"]')!,
            {
              target: { value: "2026-12-20T10:15" },
            },
          );
        },
      ],
      [
        "חוזר (Cron)",
        async () => {
          const cron = screen.getByPlaceholderText("0 9 * * *");
          await user.clear(cron);
          await user.type(cron, "30 8 * * 1");
        },
      ],
    ];
    for (const [kind, fill] of kinds) {
      await user.click(screen.getByRole("button", { name: /משימה חדשה/ }));
      const dialog = await screen.findByRole("dialog");
      expect(html(dialog)).toMatchSnapshot(`dialog ${kind}`);
      await user.type(
        screen.getByPlaceholderText("מה הסוכן צריך לעשות?"),
        ` משימה ${kind} `,
      );
      await user.type(screen.getByPlaceholderText(/פרט מה לבצע/), "הוראות");
      if (fill) {
        await pick(0, kind);
        await fill();
      }
      await user.click(screen.getByRole("button", { name: "צור משימה" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    }
    expect(
      tasksDb.calls.filter(
        (c) => c[1] !== "select" && c[1] !== "eq" && c[1] !== "order",
      ),
    ).toMatchSnapshot();
  });
});
