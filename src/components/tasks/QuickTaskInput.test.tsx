import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { stubResizeObserver } from "@/test/stubResizeObserver";
import { QuickTaskInput } from "./QuickTaskInput";

beforeAll(() => {
  stubResizeObserver();
});

describe("QuickTaskInput self-reminder", () => {
  it("saves a reminder when only its date is picked, at the default time", async () => {
    const user = userEvent.setup();
    const onAddTask = vi.fn();
    render(
      <QuickTaskInput onAddTask={onAddTask} defaultCampaignerId="camp-1" />,
    );

    await user.type(screen.getByPlaceholderText("משימה חדשה..."), "להתקשר");
    await user.click(screen.getByRole("button", { name: /שייוך/ }));
    await user.click(screen.getByLabelText(/הזכר לי על המשימה/));
    await user.type(screen.getByLabelText("תאריך התזכורת"), "2026-12-08");
    await user.click(screen.getByRole("button", { name: "הוסף משימה" }));

    expect(onAddTask).toHaveBeenCalledTimes(1);
    expect(onAddTask.mock.calls[0][0].selfReminderAt).toBe(
      new Date("2026-12-08T09:00").toISOString(),
    );
  });

  it("asks for a date while the reminder has none, and keeps save blocked", async () => {
    const user = userEvent.setup();
    render(<QuickTaskInput onAddTask={vi.fn()} defaultCampaignerId="camp-1" />);

    await user.type(screen.getByPlaceholderText("משימה חדשה..."), "להתקשר");
    await user.click(screen.getByRole("button", { name: /שייוך/ }));
    await user.click(screen.getByLabelText(/הזכר לי על המשימה/));

    expect(screen.getByText("יש לבחור תאריך לתזכורת")).toBeTruthy();
    expect(
      screen
        .getByRole("button", { name: "הוסף משימה" })
        .hasAttribute("disabled"),
    ).toBe(true);
  });
});
