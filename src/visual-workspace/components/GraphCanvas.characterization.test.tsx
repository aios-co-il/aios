import { createHash } from "node:crypto";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";
import { nodeKind } from "../graph/nodeKind";
import { GraphCanvas, GraphLegend } from "./GraphCanvas";
import { KIND_GRID, makeGraphCase } from "../graph/graphCases.test-fixture";

/** Renders one seeded graph, drives it and returns its digest. */
function digestOf(seed: number): string {
  cleanup();
  const c = makeGraphCase(seed);
  const rand = prng(c.rand);
  const spy = vi.spyOn(Math, "random").mockImplementation(rand);
  const log: Array<string> = [];
  /** Records a selection. */
  function onSelect(n: { id: string } | null) {
    log.push("select " + (n ? n.id : "null"));
  }
  const { container } = render(
    <GraphCanvas
      nodes={c.nodes}
      edges={c.edges}
      selectedId={c.selectedId}
      onSelect={c.withSelect ? onSelect : undefined}
    />,
  );
  const shots = [container.innerHTML];
  const svg = container.querySelector("svg");
  if (svg) {
    svg.getBoundingClientRect = () =>
      ({ width: 500, height: 350, top: 0, left: 0 }) as DOMRect;
    if (c.wheel) {
      fireEvent.wheel(svg, { deltaY: c.wheel });
      shots.push(svg.getAttribute("viewBox") ?? "");
    }
    if (c.drag) {
      fireEvent.pointerDown(svg, { clientX: 100, clientY: 100, pointerId: 1 });
      fireEvent.pointerMove(svg, {
        clientX: 100 + c.drag[0],
        clientY: 100 + c.drag[1],
      });
      fireEvent.pointerUp(svg);
      fireEvent.pointerMove(svg, { clientX: 0, clientY: 0 });
      shots.push(svg.getAttribute("viewBox") ?? "");
    }
    const groups = svg.querySelectorAll("g.cursor-pointer");
    if (c.clickNode !== null && groups[c.clickNode]) {
      fireEvent.click(groups[c.clickNode]);
    }
    if (c.clickBackground) {
      fireEvent.click(svg);
    }
  } else {
    fireEvent.pointerMove(container);
  }
  spy.mockRestore();
  const state = JSON.stringify({ shots, log });
  return createHash("sha256").update(state).digest("hex").slice(0, 16);
}

describe("GraphCanvas characterization", () => {
  it("keeps the same layout, view box and selections for 150 seeded graphs", () => {
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 150; seed++) {
      digests.push(seed + ":" + digestOf(seed));
    }
    expect(digests).toMatchSnapshot();
  });

  it("keeps the same node kinds and legend", () => {
    cleanup();
    const kinds = KIND_GRID.map(([t, f]) => nodeKind(t, f));
    const { container } = render(<GraphLegend />);
    expect({ kinds, legend: container.innerHTML }).toMatchSnapshot();
  });
});
