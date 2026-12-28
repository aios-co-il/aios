import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { TriggerKeywordMatch } from "./TriggerKeywordMatch";

beforeAll(() => {
  Object.assign(HTMLElement.prototype, {
    hasPointerCapture: () => false,
    releasePointerCapture: () => {},
    scrollIntoView: () => {},
  });
});

describe("TriggerKeywordMatch", () => {
  it("starts on the plain match and saves the addressed one", async () => {
    const user = userEvent.setup();
    const onConfigChange = vi.fn();
    render(
      <TriggerKeywordMatch
        match={undefined}
        mentionPhones={undefined}
        onConfigChange={onConfigChange}
      />,
    );
    expect(screen.queryByLabelText("המספר של האדם")).toBeNull();
    await user.click(screen.getByRole("combobox"));
    await user.click(
      screen.getByRole("option", { name: "פונים לאדם בשמו או בתיוג" }),
    );
    expect(onConfigChange).toHaveBeenCalledWith("keyword_match", "addressed");
  });

  it("saves the person's number", async () => {
    const user = userEvent.setup();
    const onConfigChange = vi.fn();
    render(
      <TriggerKeywordMatch
        match="addressed"
        mentionPhones="050"
        onConfigChange={onConfigChange}
      />,
    );
    await user.type(screen.getByLabelText("המספר של האדם"), "1");
    expect(onConfigChange).toHaveBeenCalledWith("mention_phones", "0501");
  });
});
