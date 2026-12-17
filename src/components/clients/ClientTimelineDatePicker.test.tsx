import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ClientTimelineDatePicker } from "./ClientTimelineDatePicker";

describe("ClientTimelineDatePicker", () => {
  it("calls onUpdate with null when clearing the date", async () => {
    const onUpdate = vi.fn();
    const user = userEvent.setup();

    render(
      <ClientTimelineDatePicker
        clientId="client-1"
        field="end_date"
        currentDate="2026-09-01"
        onUpdate={onUpdate}
      />,
    );

    await user.click(screen.getByRole("button", { name: /01\/09\/2026/ }));
    await user.click(screen.getByRole("button", { name: "נקה תאריך" }));

    expect(onUpdate).toHaveBeenCalledWith("client-1", "end_date", null);
  });
});
