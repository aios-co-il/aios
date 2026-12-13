/** Seeded user actions on the field placer: pick, place, drag, resize, edit and page through. */
import { fireEvent } from "@testing-library/react";
import { POINTER_ACTIONS, all, point } from "./placerPointerSteps.test-fixture";
import { viewer } from "./placerStubs.test-fixture";
import { pick } from "./placerWorld.test-fixture";

type R = () => number;

/** The chips above the page: buttons that carry a colour dot. */
function chips(root: HTMLElement) {
  return all(root, "button").filter((b) =>
    b.querySelector(":scope > div.w-2.h-2.rounded"),
  );
}

function clickOne(r: R, list: Array<HTMLElement>): string {
  if (list.length === 0) {
    return "none";
  }
  fireEvent.click(pick(r, list));
  return "ok";
}

const ACTIONS: Array<[string, (root: HTMLElement, r: R) => string]> = [
  [
    "type",
    (root, r) =>
      clickOne(
        r,
        all(root, "aside > div:first-child > div:first-of-type > button"),
      ),
  ],
  ["recipient", (root, r) => clickOne(r, all(root, "aside .border-t button"))],
  ...POINTER_ACTIONS,
  ["chip", (root, r) => clickOne(r, chips(root))],
  [
    "chipX",
    (root, r) => {
      const xs = chips(root).map(
        (c) => c.querySelector("svg") as unknown as HTMLElement,
      );
      return clickOne(r, xs);
    },
  ],
  [
    "boxX",
    (root, r) => {
      const xs = all(root, "[data-sig-field] > button");
      if (xs.length === 0) {
        return "none";
      }
      const x = pick(r, xs);
      fireEvent.pointerDown(x, point(r));
      fireEvent.click(x);
      return "ok";
    },
  ],
  ["nudge", (root, r) => clickOne(r, all(root, "button[title]"))],
  ["required", (root, r) => clickOne(r, all(root, "[role=switch]"))],
  ["fill", (root, r) => clickOne(r, all(root, "[data-testid=fill-settings]"))],
  ["nav", (root, r) => clickOne(r, all(root, "nav button"))],
  ["thumb", (root, r) => clickOne(r, all(root, "[data-testid^=thumb-]"))],
  [
    "pages",
    (root, r) => {
      viewer.pages = pick(r, [0, 1, 2, 3, 4]);
      return clickOne(r, all(root, "[data-testid=viewer-pages]"));
    },
  ],
  [
    "height",
    (root, r) => {
      viewer.height = pick(r, [0, 120, 600, 1500]);
      return clickOne(r, all(root, "[data-testid=viewer-height]"));
    },
  ],
];

/** Runs one seeded action and names it with its outcome. */
export function step(root: HTMLElement, r: R): string {
  const weights = [4, 1, 5, 1, 4, 2, 3, 1, 2, 1, 1, 2, 2, 1, 2, 2, 1, 1];
  let roll = r() * weights.reduce((a, b) => a + b, 0);
  let i = 0;
  while (roll >= weights[i]) {
    roll -= weights[i];
    i++;
  }
  const [name, act] = ACTIONS[i];
  return `${name}:${act(root, r)}`;
}
