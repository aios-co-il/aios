/** Seeded pointer actions on the field placer's page: place, drag, hover and resize. */
import { fireEvent } from "@testing-library/react";
import { BOX } from "./placerStubs.test-fixture";
import { pick } from "./placerWorld.test-fixture";

type R = () => number;

/** Every element under `root` that matches `selector`. */
export function all(root: HTMLElement, selector: string): Array<HTMLElement> {
  return Array.from(root.querySelectorAll<HTMLElement>(selector));
}

/** A client point around the page box, sometimes outside it. */
export function point(r: R) {
  return {
    clientX: BOX.left - 60 + Math.floor(r() * (BOX.width + 120)),
    clientY: BOX.top - 60 + Math.floor(r() * (BOX.height + 120)),
  };
}

/** Moves the pointer over the window a few times, then ends with up or cancel. */
function sweep(r: R): void {
  const moves = 1 + Math.floor(r() * 3);
  for (let i = 0; i < moves; i++) {
    fireEvent.pointerMove(window, point(r));
  }
  if (r() < 0.85) {
    fireEvent[r() < 0.8 ? "pointerUp" : "pointerCancel"](window, point(r));
  }
}

/** The page actions, in the order the step weights expect. */
export const POINTER_ACTIONS: Array<
  [string, (root: HTMLElement, r: R) => string]
> = [
  [
    "place",
    (root, r) => {
      const box = root.querySelector<HTMLElement>("[data-testid=viewer]")!;
      const at = point(r);
      fireEvent.pointerDown(box, at);
      const d = pick(r, [0, 2, 3, 4, 5, 9]);
      if (r() < 0.9) {
        fireEvent.pointerUp(box, {
          clientX: at.clientX + d,
          clientY: at.clientY + (r() < 0.5 ? d : 0),
        });
      }
      return "ok";
    },
  ],
  [
    "upOnField",
    (root, r) => {
      const boxes = all(root, "[data-sig-field]");
      if (boxes.length === 0) {
        return "none";
      }
      const at = point(r);
      if (r() < 0.7) {
        fireEvent.pointerDown(root.querySelector("[data-testid=viewer]")!, at);
      }
      fireEvent.pointerUp(pick(r, boxes), at);
      return "ok";
    },
  ],
  [
    "drag",
    (root, r) => {
      const boxes = all(root, "[data-sig-field]");
      if (boxes.length === 0) {
        return "none";
      }
      fireEvent.pointerDown(pick(r, boxes), point(r));
      sweep(r);
      return "ok";
    },
  ],
  [
    "hover",
    (root, r) => {
      const boxes = all(root, "[data-sig-field]");
      if (boxes.length === 0) {
        return "none";
      }
      fireEvent[r() < 0.6 ? "pointerEnter" : "pointerLeave"](pick(r, boxes));
      return "ok";
    },
  ],
  [
    "resize",
    (root, r) => {
      const handles = all(root, "[data-resize-handle]");
      if (handles.length === 0) {
        return "none";
      }
      fireEvent.pointerDown(pick(r, handles), point(r));
      sweep(r);
      return "ok";
    },
  ],
  [
    "looseMove",
    (_root, r) => {
      sweep(r);
      return "ok";
    },
  ],
];
