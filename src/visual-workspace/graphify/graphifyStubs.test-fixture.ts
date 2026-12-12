/* eslint-disable @typescript-eslint/no-explicit-any -- stub props */
import { createElement } from "react";

/** A GraphCanvas stand-in that shows its props and lets the flow select. */
export function StubCanvas(p: any) {
  return createElement(
    "div",
    { "data-stub": "canvas" },
    JSON.stringify({ n: p.nodes, e: p.edges, s: p.selectedId }),
    ...p.nodes.map((n: any) =>
      createElement(
        "button",
        { key: n.id, "data-node": n.id, onClick: () => p.onSelect?.(n) },
        n.id,
      ),
    ),
    createElement("button", {
      "data-node": "bg",
      onClick: () => p.onSelect?.(null),
    }),
  );
}

/** A GraphLegend stand-in. */
export function StubLegend() {
  return createElement("i", null, "legend");
}
