import type { CSSProperties } from "react";

/** Inline style of a connection dot; `left` places it along the node edge. */
export function handleStyle(background: string, left?: string): CSSProperties {
  return {
    ...(left === undefined ? {} : { left }),
    background,
    width: 12,
    height: 12,
    border: "2px solid white",
  };
}

/** Left offset of dot `index` when `count` dots share one edge. */
export function spreadLeft(index: number, count: number) {
  return `${((index + 1) / (count + 1)) * 100}%`;
}
