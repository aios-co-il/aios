import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ConnectViaChoice } from "./ConnectViaChoice";

describe("ConnectViaChoice", () => {
  it("marks the current choice and reports the other one", async () => {
    const onChange = vi.fn();
    render(<ConnectViaChoice value="kapso" onChange={onChange} />);

    expect(screen.getByRole("radio", { name: /Kapso/ })).toBeChecked();
    await userEvent.click(screen.getByRole("radio", { name: /חיבור ישיר/ }));

    expect(onChange).toHaveBeenCalledWith("meta");
  });
});
