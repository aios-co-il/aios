/** Seeded steps for the signature document viewer's characterization test. */
import { act, fireEvent } from "@testing-library/react";
import { pick, seededPdfState, world } from "./viewerWorld.test-fixture";

/** What the harness lets a step change. */
export type Controls = { reprop: () => void; rerender: () => void };

/** Plays one seeded step and returns what it did. */
export function step(r: () => number, c: Controls): string {
  const roll = r();
  if (roll < 0.2 && world.held.length > 0) {
    const i = Math.floor(r() * world.held.length);
    const [held] = world.held.splice(i, 1);
    const fail = r() < 0.3;
    act(() => held.settle(fail));
    return `settle ${held.label} ${String(fail)}`;
  }
  if (roll < 0.4) {
    act(() => c.reprop());
    return "reprop";
  }
  if (roll < 0.55) {
    world.pdfState = seededPdfState(r);
    act(() => c.rerender());
    return `pdf ${JSON.stringify(world.pdfState)}`;
  }
  if (roll < 0.68) {
    world.height = pick(r, [0, 120, 480.5]);
    world.width = pick(r, [0, 300]);
    world.parentWidth = pick(r, [0, 640]);
    act(() => {
      for (const o of world.observers.filter((x) => x.on)) {
        o.cb();
      }
    });
    return `resize ${world.height} ${world.width} ${world.parentWidth}`;
  }
  if (roll < 0.78) {
    const img = document.querySelector("img");
    if (img) {
      fireEvent.load(img);
    }
    return `load ${String(!!img)}`;
  }
  const outer = document.body.querySelector("div > div");
  if (!outer) {
    return "no box";
  }
  if (r() < 0.5) {
    fireEvent.pointerDown(outer);
    return "down";
  }
  fireEvent.pointerUp(outer);
  return "up";
}
