import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DelayStepConfig } from "./DelayStepConfig";
import { delayUnitLabel } from "./delayUnits";

vi.mock("@/hooks/useLeadStatuses", () => ({
  useLeadStatuses: () => ({
    activeStatuses: [
      { status_key: "not_relevant", label: "לא רלוונטי" },
      { status_key: "no_answer_1", label: "אין מענה 1" },
    ],
  }),
}));

describe("DelayStepConfig", () => {
  it("stores the amount under the key the engine reads", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <DelayStepConfig
        configuration={{}}

        onChange={onChange}
      />,
    );

    await user.type(screen.getByLabelText("זמן המתנה"), "7");

    expect(onChange).toHaveBeenCalledWith("delay_value", 7);
  });

  it("turns on the same-status check", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <DelayStepConfig
        configuration={{}}

        onChange={onChange}
      />,
    );

    await user.click(
      screen.getByLabelText("להמשיך רק אם הליד עדיין באותו סטטוס"),
    );

    expect(onChange).toHaveBeenCalledWith("delay_require_same_status", true);
  });

  it("shows a stored same-status check as on", () => {
    render(
      <DelayStepConfig
        configuration={{ delay_require_same_status: true }}

        onChange={vi.fn()}
      />,
    );

    expect(
      screen.getByLabelText("להמשיך רק אם הליד עדיין באותו סטטוס"),
    ).toBeChecked();
  });
});

describe("DelayStepConfig stop statuses", () => {
  it("adds a response status to the stop list", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <DelayStepConfig
        configuration={{
          delay_require_same_status: true,
          delay_stop_response_statuses: ["no_answer_1"],
        }}
        onChange={onChange}
      />,
    );

    await user.click(screen.getByLabelText("לא רלוונטי"));

    expect(onChange).toHaveBeenCalledWith("delay_stop_response_statuses", [
      "no_answer_1",
      "not_relevant",
    ]);
  });

  it("hides the stop list until the same-status check is on", () => {
    render(<DelayStepConfig configuration={{}} onChange={vi.fn()} />);

    expect(screen.queryByLabelText("לא רלוונטי")).not.toBeInTheDocument();
  });
});

describe("delayUnitLabel", () => {
  it("labels weeks, and falls back to minutes", () => {
    expect(delayUnitLabel("weeks")).toBe("שבועות");
    expect(delayUnitLabel(undefined)).toBe("דקות");
  });
});
