import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SEND_GAP } from "./sendGaps";
import { WizardSendGap } from "./WizardSendGap";

afterEach(cleanup);

describe("WizardSendGap", () => {
  it("starts at the usual wait and passes on a longer one", async () => {
    // jsdom has no layout, which the open list scrolls by.
    Element.prototype.scrollIntoView = vi.fn();
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<WizardSendGap gap={DEFAULT_SEND_GAP} onChange={onChange} />);
    const field = screen.getByRole("combobox", { name: "השהיה בין הודעות" });
    expect(field).toHaveTextContent("בין 12 ל-20 שניות");

    field.focus();
    await user.keyboard("{Enter}");
    await user.click(
      await screen.findByRole("option", { name: "בין 20 ל-40 שניות" }),
    );

    expect(onChange).toHaveBeenCalledWith({
      throttle_min_seconds: 20,
      throttle_max_seconds: 40,
    });
  });
});
