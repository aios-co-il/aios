import { describe, expect, test } from "vitest";
import {
  centeredInRect,
  clampCardSize,
  resizeFromBottomLeft,
} from "./cardGeometry";

const limits = { min: 72, max: 320 };

describe("resizeFromBottomLeft", () => {
  test("dragging the corner left grows the card and keeps its right edge", () => {
    const next = resizeFromBottomLeft(
      { size: 120, pos: { x: 500, y: 80 } },
      { dx: -40, dy: 5 },
      limits,
    );

    expect(next).toEqual({ size: 160, pos: { x: 460, y: 80 } });
  });

  test("dragging up shrinks the card, never below the minimum", () => {
    const next = resizeFromBottomLeft(
      { size: 120, pos: { x: 500, y: 80 } },
      { dx: 0, dy: -200 },
      limits,
    );

    expect(next).toEqual({ size: 72, pos: { x: 548, y: 80 } });
  });
});

test("clampCardSize keeps a saved size inside the limits", () => {
  expect(clampCardSize(1000, limits)).toBe(320);
  expect(clampCardSize(10, limits)).toBe(72);
});

test("a new card opens at the top centre of the chat column", () => {
  expect(centeredInRect({ left: 1000, top: 0, width: 400 }, 120, 64)).toEqual({
    x: 1140,
    y: 64,
  });
});
