import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import "./flowNodeStubs.test-fixture";
import { FlowNodeRF } from "./FlowNodeRF";

describe("merge input rendering", () => {
  it.each([
    [999, 20],
    [-10, 1],
    [3.8, 3],
    [0, 2],
  ])("bounds %s to %s handles", (count, expected) => {
    const view = render(
      <FlowNodeRF
        data={{
          nodeData: {
            id: "merge",
            step_type: "merge",
            configuration: { input_count: count },
            position_x: 0,
            position_y: 0,
            sort_order: 0,
          },
          onDelete: vi.fn(),
          onSelect: vi.fn(),
        }}
      />,
    );

    expect(
      view.container.querySelectorAll('[data-handle="target"]'),
    ).toHaveLength(expected);
    expect(view.getByText(`ממזג ${expected} נתיבים`)).toBeTruthy();
  });
});
