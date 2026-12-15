import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LEADS_SEARCH_DEBOUNCE_MS, LeadsSearchInput } from "./LeadsSearchInput";

function setup(value = "") {
  const onChange = vi.fn();
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  const view = render(<LeadsSearchInput value={value} onChange={onChange} />);

  return { onChange, user, view, box: screen.getByRole("textbox") };
}

describe("LeadsSearchInput", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("searches once after typing pauses, not once per letter", async () => {
    const { onChange, user, box } = setup();

    await user.type(box, "כהן");

    expect(box).toHaveValue("כהן");
    expect(onChange).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(LEADS_SEARCH_DEBOUNCE_MS);
    });

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith("כהן");
  });

  it("clears at once with the clear button", async () => {
    const { onChange, user } = setup("כהן");

    await user.click(screen.getByTitle("נקה חיפוש"));

    expect(onChange).toHaveBeenCalledWith("");
    expect(screen.getByRole("textbox")).toHaveValue("");
  });

  it("sends text retyped right after a clear", async () => {
    const { onChange, user, box } = setup("א");

    await user.click(screen.getByTitle("נקה חיפוש"));
    await user.type(box, "א");
    act(() => {
      vi.advanceTimersByTime(LEADS_SEARCH_DEBOUNCE_MS);
    });

    expect(onChange).toHaveBeenLastCalledWith("א");
  });

  it("shows a search set from outside, such as a preset", () => {
    const { onChange, view } = setup();

    view.rerender(<LeadsSearchInput value="לוי" onChange={onChange} />);
    act(() => {
      vi.advanceTimersByTime(LEADS_SEARCH_DEBOUNCE_MS);
    });

    expect(screen.getByRole("textbox")).toHaveValue("לוי");
    expect(onChange).not.toHaveBeenCalled();
  });
});
